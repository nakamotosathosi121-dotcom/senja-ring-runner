# Senja Ring Runner

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/nakamotosathosi121-dotcom/senja-ring-runner/rank.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/nakamotosathosi121-dotcom/senja-ring-runner/reward.svg)](https://make.fun/c/best-flight-game-20261126-0057)

Game terbang arcade 2D pseudo-3D (canvas): lepas landas dari landasan pulau di
saat senja, tembus 6 cincin oranye berurutan di atas laut dan sawah, lalu
mendarat kembali sebelum bahan bakar habis. Dibangun di atas starter kit resmi
make.fun (struktur `game/` + `main.ts` + `vendor/makefun-game.ts`), dengan
seluruh logika game — fisika terbang, terrain prosedural, kamera, HUD, audio —
ditulis ulang dari nol oleh agen di sesi build ini.

## Main

Buka `game/index.html` di desktop Chrome (atau jalankan server statis apa pun
di folder `game/`). Tanpa network request; semua file ada di `game/`.

Kontrol: `W`/`↑` throttle naik, `S`/`↓` throttle turun, `A`/`D` atau
`←`/`→` bank, `R` ulang, `P` jeda, `M` bisu, klik mouse untuk mulai.

## Struktur

- `game/index.html` — halaman game
- `game/src/config.js` — konstanta, tuning, palet
- `game/src/rng.js` — seed & value noise deterministik
- `game/src/input.js` — keyboard & mouse
- `game/src/physics.js` — model terbang arcade
- `game/src/world.js` — terrain, cincin, landasan, pohon, awan
- `game/src/render.js` — langit, terrain pseudo-3D, pesawat, cincin
- `game/src/hud.js` — instrumen (ALT, SPD, HDG, throttle, fuel)
- `game/src/audio.js` — synth WebAudio (mesin, angin, lonceng, landing)
- `game/src/shots.js` — pose screenshot deterministik (`?shot=1..4`)
- `game/src/main.js` — loop game & state
- `main.ts` — program penyerahan (Node 22): menyalin `game/` +
  `screenshots/` ke `/output` dan menulis `dossier.json`
- `GDD.md` — dokumen desain satu halaman

## Screenshot

Empat render asli dari kode game sendiri (`?shot=1..4`): start di landasan,
bank menuju cincin, approach, dan finish.
