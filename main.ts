// main.ts — program penyerahan (Node 22, standard library only).
// Menyalin game/ dan screenshots/ dari repositori ke direktori output
// (/output di grader, atau MAKEFUN_OUTPUT_DIR di luar grader), lalu menulis
// /output/dossier.json dengan buildDossier dari vendor/makefun-game.ts.
// Dijalankan dua kali oleh grader; kedua run harus menulis byte yang sama:
// penyalinan file bersifat deterministik dan dossier ditulis dari isi direktori.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = new URL('.', import.meta.url).pathname;
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const gameOut = join(outDir, 'game');
const shotsOut = join(outDir, 'screenshots');
const dossierOut = join(outDir, 'dossier.json');

// Bersihkan hasil run sebelumnya (hanya tiga jalur milik entri ini) supaya
// run kedua menulis byte yang sama dengan run pertama.
rmSync(gameOut, { recursive: true, force: true });
rmSync(shotsOut, { recursive: true, force: true });
rmSync(dossierOut, { force: true });

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), gameOut, { recursive: true });
cpSync(join(repoRoot, 'screenshots'), shotsOut, { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(dossierOut, dossier);
console.log(`dossier.json written (${dossier.length} bytes) to ${outDir}`);
