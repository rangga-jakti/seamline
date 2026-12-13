// SEAMLINE hand-in program (Node 22, standard library only).
// Stitch three foes into one seam and every hit lands three times; pull the
// seam through thorns, and stop Shearers cutting the thread. The game is
// plain static files under game/ (index.html plus ES modules, no library,
// no network request). This program copies game/ and screenshots/ to
// /output and writes /output/dossier.json with the vendored make.fun
// library, so the judge reads the contact sheet and source outline of
// exactly this build. Locally: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}
if (!existsSync(join(out, 'game', 'index.html'))) {
  console.error('main.ts: game/index.html missing after copy; the game cannot open.');
  process.exit(1);
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('SEAMLINE dossier written to ' + join(out, 'dossier.json'));
} catch (error) {
  if (error instanceof DossierError) {
    console.error('main.ts: dossier refused: ' + error.message);
    process.exit(1);
  }
  throw error;
}
