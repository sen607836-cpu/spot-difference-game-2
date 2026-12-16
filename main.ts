// Echo Gallery packaging for the make.fun grader (Node 22, no build step).
//
// Running `node main.ts` stages the entry into the output directory
// (/output, or $MAKEFUN_OUTPUT_DIR for a local dry run):
//   game/         the playable static files
//   screenshots/  the four stills, first by name is the cover
//   dossier.json  built by the vendored library in vendor/makefun-game.ts
//
// The caps below mirror the bounty's gate so a local run fails exactly
// where the grader would. Exit 0 = dossier written.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyTree(from: string, to: string): number {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
  let files = 0;
  for (const name of readdirSync(to, { recursive: true }) as string[]) {
    if (statSync(join(to, name)).isFile()) files++;
  }
  return files;
}

const gameFiles = copyTree(join(here, 'game'), join(out, 'game'));
const shotsDir = join(here, 'screenshots');
const shotFiles = existsSync(shotsDir) ? copyTree(shotsDir, join(out, 'screenshots')) : 0;

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(
    `Echo Gallery staged in ${out}: ${gameFiles} game files, ${shotFiles} screenshots, ` +
    `dossier.json ${Buffer.byteLength(dossier)} bytes.`,
  );
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Echo Gallery does not fit the gate: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
