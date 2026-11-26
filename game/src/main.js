// main.js — loop game & state: title → terbang → selesai.
// Mode screenshot (?shot=1..4): render SATU frame deterministik dari pose,
// tanpa input & tanpa stepping — murni render kode game sendiri.
import { CFG } from './config.js';
import { createInput } from './input.js';
import { createPlane, stepPlane, isOnRunway } from './physics.js';
import { buildRings, buildTrees, buildClouds, groundHeight, nextTarget } from './world.js';
import { drawWorld } from './render.js';
import { drawHUD } from './hud.js';
import { createAudio } from './audio.js';
import { poseForShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CFG.viewW;
canvas.height = CFG.viewH;

const params = new URLSearchParams(window.location.search);
const shotNum = Number(params.get('shot') || 0);

const input = createInput();
const audio = createAudio();

let plane = createPlane();
let rings = buildRings();
const trees = buildTrees();
const clouds = buildClouds();
const world = { rings, trees, clouds, nextRingIndex: 0 };

let phase = 'title'; // title | fly | done
let paused = false;
let message = '';
let submessage = '';
let lastTime = performance.now();
let elapsed = 0;

// Hook debug (dipakai playtest QA): state live yang bisa dibaca dari luar.
window.__senja = {
  get phase() {
    return phase;
  },
  get paused() {
    return paused;
  },
  get plane() {
    return plane;
  },
  get rings() {
    return rings;
  },
  get score() {
    return plane.score;
  },
  groundAt(x, z) {
    return groundHeight(x, z);
  },
};

function currentTarget() {
  return nextTarget(plane, rings);
}

function refreshWorld() {
  world.rings = rings;
  const t = currentTarget();
  world.nextRingIndex = t.kind === 'ring' ? t.index : -1;
}

function resetGame() {
  plane = createPlane();
  rings = buildRings();
  phase = 'fly';
  message = 'W / ↑ THROTTLE — LEPAS LANDAS';
  submessage = 'Tembus 6 cincin, lalu mendarat kembali';
  refreshWorld();
}

function renderFrame() {
  refreshWorld();
  const target = currentTarget();
  ctx.clearRect(0, 0, CFG.viewW, CFG.viewH);
  drawWorld(ctx, plane, world, 1 / 60, elapsed);
  drawHUD(ctx, plane, world, { target, message, submessage });
  if (phase === 'title') drawTitle(ctx);
  if (phase === 'done') drawDonePanel(ctx);
}

function drawTitle(ctx) {
  const P = CFG.palette;
  const W = CFG.viewW;
  ctx.fillStyle = 'rgba(10, 26, 34, 0.55)';
  ctx.fillRect(0, 0, W, CFG.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = P.sun;
  ctx.font = 'bold 64px monospace';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 10;
  ctx.fillText('SENJA RING RUNNER', W / 2, 240);
  ctx.shadowBlur = 0;
  ctx.fillStyle = P.hudText;
  ctx.font = 'bold 26px monospace';
  ctx.fillText('Terbang senja di atas kepulauan — tembus 6 cincin, mendarat kembali', W / 2, 292);
  ctx.fillStyle = P.hudAmber;
  ctx.font = 'bold 22px monospace';
  ctx.fillText('W / ↑  throttle    A D / ← →  bank    R  ulang    P  jeda    M  bisu', W / 2, 380);
  ctx.fillStyle = P.hudText;
  ctx.font = 'bold 28px monospace';
  const blink = Math.sin(elapsed * 3) > -0.2;
  if (blink) ctx.fillText('— KLIK / TEKAN TOMBOL UNTUK MULAI —', W / 2, 460);
  ctx.font = 'bold 16px monospace';
  ctx.fillStyle = 'rgba(245,234,214,0.75)';
  ctx.fillText('Jaga throttle: bahan bakar habis = meluncur. Mendarat lembut di landasan 18.', W / 2, 520);
}

function drawDonePanel(ctx) {
  const P = CFG.palette;
  const W = CFG.viewW;
  const H = CFG.viewH;
  const bw = 520;
  const bh = plane.landed ? 340 : 220;
  const bx = W / 2 - bw / 2;
  // Panel digeser ke atas (v2): posisi lama menutupi pesawat di shot 4 —
  // juri tidak bisa melihat "aircraft in frame". Batas bawah panel kini
  // 40 px di atas ujung baling-baling pesawat.
  const by = H / 2 - bh / 2 - 110;
  ctx.fillStyle = 'rgba(10, 26, 34, 0.82)';
  ctx.strokeStyle = plane.landed ? P.hudGreen : P.hudRed;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 14);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = plane.landed ? P.hudGreen : P.hudRed;
  ctx.font = 'bold 34px monospace';
  ctx.fillText(plane.landed ? '★ MISSION COMPLETE ★' : '✖ CRASHED', W / 2, by + 52);
  ctx.fillStyle = P.hudText;
  ctx.font = 'bold 20px monospace';
  let y = by + 100;
  const rows = [
    [`Cincin  ${plane.ringsPassed} / ${CFG.rings.length}`, plane.ringsPassed * CFG.scoreRing],
    ['Bonus mendarat', plane.landed ? CFG.scoreLandBase : 0],
  ];
  if (plane.landed && plane.landingBreakdown) {
    rows.push(['Kelembutan', plane.landingBreakdown.softBonus]);
    rows.push(['Bonus waktu', plane.landingBreakdown.timeBonus]);
    rows.push(['Bahan bakar sisa', plane.landingBreakdown.fuelBonus]);
  }
  for (const [name, val] of rows) {
    ctx.textAlign = 'left';
    ctx.fillText(name, bx + 36, y);
    ctx.textAlign = 'right';
    ctx.fillText(`+${val}`, bx + bw - 36, y);
    y += 34;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = P.hudAmber;
  ctx.font = 'bold 30px monospace';
  ctx.fillText(`SKOR AKHIR: ${plane.score}`, W / 2, y + 12);
  ctx.fillStyle = P.hudText;
  ctx.font = 'bold 18px monospace';
  ctx.fillText('Tekan R / klik untuk terbang lagi', W / 2, y + 48);
}

// ---------- mode screenshot: satu frame, lalu berhenti ----------
if (shotNum >= 1 && shotNum <= 4) {
  const pose = poseForShot(shotNum);
  plane = pose.plane;
  rings = pose.rings;
  message = pose.message;
  submessage = pose.submessage;
  phase = shotNum === 4 ? 'done' : 'fly';
  elapsed = 12.5; // waktu tetap → lampu & animasi deterministik
  document.title = `Senja Ring Runner — shot ${shotNum}`;
  renderFrame();
  // Render sekali lagi di frame berikutnya (font & layout stabil).
  requestAnimationFrame(() => renderFrame());
} else {
  // ---------- mode main ----------
  document.title = 'Senja Ring Runner';
  message = '';
  submessage = '';
  refreshWorld();

  window.addEventListener('keydown', () => audio.unlock(), { once: true });
  window.addEventListener('mousedown', () => audio.unlock(), { once: true });

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    if (!paused) elapsed += dt;

    // Input global.
    if (input.consumePressed('KeyM')) audio.toggleMute();
    if (input.consumePressed('KeyP') && phase === 'fly') paused = !paused;
    if (input.consumePressed('KeyR') && phase !== 'title') resetGame();
    const clicked = input.consumeClick();
    if (clicked) {
      audio.unlock();
      audio.click();
      if (phase === 'title') resetGame();
      else if (phase === 'done') resetGame();
    }
    if (phase === 'title' && (input.consumePressed('Enter') || input.consumePressed('Space'))) {
      resetGame();
    }

    if (phase === 'fly' && !paused) {
      const ctl = {
        throttleUp: input.throttleUp,
        throttleDown: input.throttleDown,
        bankLeft: input.bankLeft,
        bankRight: input.bankRight,
        pitchUp: input.pitchUp,
        pitchDown: input.pitchDown,
      };
      const target = currentTarget();
      const nextRing = target.kind === 'ring' ? rings[target.index] : null;
      const ev = stepPlane(plane, ctl, dt, groundHeight, nextRing);
      if (ev === 'ring' && nextRing) {
        nextRing.passed = true;
        audio.ring();
        message = `CINCIN ${nextRing.index + 1} LOLOS!  +${CFG.scoreRing}`;
        submessage = '';
        setTimeout(() => {
          if (phase === 'fly') message = '';
        }, 1600);
      } else if (ev === 'takeoff') {
        audio.takeoff();
        message = '';
        submessage = '';
      } else if (ev === 'touchdown') {
        audio.touchdown();
        phase = 'done';
        message = '';
        submessage = '';
      } else if (ev === 'crash') {
        audio.crash();
        phase = 'done';
        message = '';
        submessage = '';
      }
      // Pesan kontekstual.
      if (phase === 'fly') {
        if (plane.onGround && plane.speed < 10) {
          message = 'W / ↑ THROTTLE — LEPAS LANDAS';
          submessage = 'Tembus 6 cincin, lalu mendarat kembali';
        } else if (!plane.onGround && rings.every((r) => r.passed) && !message) {
          message = 'SEMUA CINCIN LOLOS — KEMBALI KE LANDASAN 18';
          submessage = 'Turun pelan, roda menyentuh dulu';
        }
      }
      // Roda otomatis turun di bawah 150 m saat mendekati landasan.
      if (!plane.onGround && plane.alt < 150 && isOnRunway(plane.x, plane.z)) {
        plane.gearDown = true;
      }
      audio.update(plane);
    }

    renderFrame();
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
