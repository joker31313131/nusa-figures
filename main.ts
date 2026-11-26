/*
 * Entrypoint for the statistics site entry.
 *
 * The site itself is the plain static bundle in ./app (ES modules plus CSS, no bundler,
 * nothing fetched at runtime). This script packages it: it mirrors ./app and ./screenshots
 * into the output directory and drops the judge-facing dossier.json beside them.
 *
 *   MAKEFUN_OUTPUT_DIR=out npx tsx main.ts
 *
 * The dossier is produced by the vendored make.fun helper, which must stay untouched so the
 * bytes match the scorer's own copy. The caps below mirror the gate's limits: an entry with
 * too many screenshots, oversized shots, or a bloated app/ tree is refused rather than shipped.
 */

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier } from './vendor/makefun-frontend.ts';

const GATE_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
};

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const dossierPath = join(outputDir, 'dossier.json');

function stage(name: string): void {
  const from = join(rootDir, name);
  if (!existsSync(from)) return;
  cpSync(from, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });

stage('app');
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
stage('screenshots');

writeFileSync(dossierPath, buildDossier(outputDir, GATE_CAPS));

process.stdout.write(`dossier written to ${dossierPath}\n`);
