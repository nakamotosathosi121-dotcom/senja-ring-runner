# GDD — Senja Ring Runner (satu halaman)

## Identitas
- **Judul:** Senja Ring Runner — terbang senja di atas kepulauan.
- **Genre:** Flight game arcade 2D pseudo-3D (canvas), keyboard + mouse, offline, tanpa network.
- **Fantasi pemain:** Pilot pesawat prop kecil di golden hour; lepas landas dari landasan
  pulau, menembus 6 cincin oranye berurutan di atas laut dan sawah, lalu mendarat
  kembali sebelum bahan bakar habis.

## Core loop (60–180 detik per sortie)
TAKEOFF (landasan) → FLY (cincin 1–6 berurutan, kompas menunjuk cincin aktif)
→ APPROACH (kembali ke landasan) → LANDING (sentuhan halus) → SKOR.
Gagal kapan saja: bahan bakar habis, menabrak terrain, atau mendarat kasar.

## Win / Lose
- **Menang (skor penuh):** semua cincin dilewati + mendarat di landasan.
- **Sebagian:** cincin yang dilewati tetap dihitung walau crash / kehabisan bahan bakar.
- **Kalah:** crash ke terrain/laut, atau mendarat di luar landasan dengan kecepatan
  vertikal tinggi.

## Ekonomi skor (maks ~1.500)
- Cincin: 100 poin tiap cincin (6 × 100 = 600).
- Mendarat: 300 dasar + sampai 200 bonus kelembutan (kecepatan vertikal rendah,
  di tengah landasan, roda menyentuh dulu).
- Bahan bakar sisa: × 2 poin (maks ~200).
- Bonus waktu: sampai 200 (lebih cepat dari par 150 detik).
- Crash: skor cincin tetap tersimpan, tanpa bonus mendarat.

## Kontrol
- `W`/`↑` throttle naik, `S`/`↓` throttle turun, `A`/`D` atau `←`/`→` bank kiri/kanan.
- `R` ulang sortie, `P` jeda, `M` bisu, klik mouse untuk mulai / mulai ulang.
- Tidak ada kontrol yang butuh presisi piksel; semua lewat keyboard.

## Model terbang (arcade, bukan sim)
- Kecepatan: stall 55 kt, jelajah ~120 kt, maks 160 kt.
- Bank → belok; pitch → naik/turun; throttle → kecepatan.
- Di bawah stall pesawat tenggelam (peringatan STALL berkedip di HUD).
- Angin silang konstan 8 kt dari barat (ditampilkan di HUD, memengaruhi drift).
- Bahan bakar: 100 unit; boros di throttle penuh (~0,55/detik), hemat di jelajah
  (~0,25/detik). Sortie penuh ≈ 3 menit — throttle discipline yang dinilai juri.

## Dunia
- Kepulauan prosedural dari seed tetap: laut teal, pantai pasir, sawah hijau,
  bukit gelap, 1 landasan di pulau utama, 6 cincin di atas laut/sawah, pohon
  tersebar, awan parallax, matahari rendah di barat.
- Rute cincin (ketinggian meter): 80 → 160 → 200 → 170 → 140 → 120.
  Cincin 1 sengaja rendah (80 m): pesawat baru lepas landas hanya sempat naik
  ~78 m sebelum mencapainya — cincin yang lebih tinggi mustahil dilewati pada
  lintasan lepas landas langsung (diukur lewat autopilot QA).
- Palet terbatas: teal laut/langit + pasir/krem + hijau sawah + **aksen oranye**
  (cincin & matahari). Satu gaya visual di semua elemen.

## Kamera & rasa
- Chase view di belakang pesawat; pesawat selalu dalam frame, membelok mengikuti
  roll (ctx rotate = −roll). Horizon miring saat bank — rasa terbang langsung terbaca.
- Speed lines di kecepatan tinggi, debu saat touchdown, asap saat crash.
- Audio synth WebAudio (dengung mesin ikut throttle, tiupan angin ikut kecepatan,
  lonceng tiap cincin, bunyi pendaratan) — semua digenerate, tanpa file.

## Struktur kode (satu file satu tugas)
- `config.js` konstanta & palet · `rng.js` seed & noise · `input.js` keyboard/mouse
- `physics.js` model terbang · `world.js` terrain/cincin/landasan/pohon/awan
- `render.js` langit, terrain pseudo-3D, pesawat, cincin · `hud.js` instrumen
- `audio.js` synth · `shots.js` pose screenshot deterministik · `main.js` loop & state.

## Screenshot (4 momen, `?shot=1..4`, render deterministik dari kode game)
1. Start — di landasan, mesin menyala, landasan lurus di depan, HUD lengkap.
2. Bank 20° menuju cincin 6 — cincin oranye DI TENGAH frame, pulau hijau &
   landasan di kejauhan di bawah. (v2: dulu cincin 2 di tepi frame di atas laut.)
3. Approach — landasan di depan, ketinggian rendah, roda turun.
4. Finish — touchdown / MISSION COMPLETE + panel skor (panel di atas, pesawat
   tetap terlihat penuh di bawahnya — v2).

## Yang sengaja tidak ada
- Tanpa Three.js / engine (risiko ESM & file://), tanpa aset unduhan, tanpa
  network, tanpa layanan luar. Semua prosedural dari kode sendiri.
