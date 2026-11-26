// config.js — konstanta, tuning dan palet Senja Ring Runner.
// Satu sumber kebenaran untuk angka-angka yang dipakai physics, world dan render.
export const CFG = {
  // Kanvas internal (diskalakan CSS ke jendela).
  viewW: 1280,
  viewH: 800,
  horizonY: 330,

  // Dunia: sumbu x = timur, z = utara (meter). Landasan di pulau utama.
  worldSeed: 20261126,
  seaLevel: 0,
  runway: { x: 0, z: 0, heading: 0, length: 700, width: 34 },

  // Cincin: [x, z, altitude] — rute berurutan di atas laut & sawah.
  rings: [
    { x: 0, z: -900, alt: 80 },
    { x: 700, z: -1500, alt: 160 },
    { x: 1500, z: -1100, alt: 200 },
    { x: 1900, z: -200, alt: 170 },
    { x: 1300, z: 700, alt: 140 },
    { x: 400, z: 900, alt: 120 },
  ],
  ringRadius: 26,

  // Model terbang (knot, meter, detik).
  stallSpeed: 55,
  cruiseSpeed: 120,
  maxSpeed: 165,
  climbRate: 14,
  sinkRate: 7,
  turnRate: 0.55, // rad/detik pada bank penuh
  maxBank: 0.6, // ~34 derajat
  accel: 22, // knot/detik pada throttle penuh
  drag: 0.10,
  fuelMax: 100,
  fuelBurnCruise: 0.20, // per detik
  fuelBurnFull: 0.45, // per detik
  windFromDeg: 270, // angin dari barat
  windKnots: 8,
  parTimeSec: 150,

  // Skor.
  scoreRing: 100,
  scoreLandBase: 300,
  scoreLandSoftMax: 200,
  scoreFuelMult: 2,
  scoreTimeMax: 200,

  // Palet terbatas: teal + pasir/krem + hijau + aksen oranye.
  palette: {
    skyTop: '#0e4a5a',
    skyMid: '#3f7d8c',
    skyLow: '#f7b267',
    sun: '#ff7b2f',
    sunCore: '#ffd9a0',
    sea: '#14606e',
    seaDeep: '#0d4250',
    sand: '#e8c98a',
    fieldA: '#5d8a4a',
    fieldB: '#7ba05b',
    hill: '#3f6b3a',
    hillFar: '#2e5238',
    runway: '#3a3f46',
    runwayLine: '#f5ead6',
    ring: '#ff7b2f',
    ringDone: '#7bc96f',
    planeCream: '#f5ead6',
    planeRed: '#c0392b',
    planeDark: '#2b2b2b',
    hudBg: 'rgba(10, 26, 34, 0.72)',
    hudAmber: '#ffb347',
    hudGreen: '#8fd694',
    hudRed: '#ff6b5e',
    hudText: '#f5ead6',
  },
};
