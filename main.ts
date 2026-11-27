// main.ts — RumahLedger's hand-in program (Node 22+, standard library only).
//
// What it does, in its own words: it takes the site in app/ and the
// screenshots in screenshots/, checks them against the competition's caps,
// and copies them into the output directory together with dossier.json —
// the summary the judge reads, written by the vendored make.fun library.
// vendor/makefun-frontend.ts is the kit's copy, unchanged: the scorer
// rebuilds the dossier with its own copy and compares byte for byte.
//
// Run it outside the grader with MAKEFUN_OUTPUT_DIR standing in for
// /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Before that, regenerate the embedded data fallback so the shipped copy
// always matches the data file:
//   node tools/build.mjs

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const SCREENSHOT_MAX_BYTES = 262144; // 256 KiB each, at most 4 shots
const SCREENSHOT_MAX_COUNT = 4;
const APP_MAX_FILES = 993;
const APP_MAX_BYTES = 16777216; // 16 MiB of app files
const INDEX_MAX_BYTES = 1048576; // app/index.html at most 1 MiB

const failures = [];

function fail(message) {
  failures.push(message);
  console.error('FAIL: ' + message);
}

function note(message) {
  console.log('ok: ' + message);
}

// The site's figures live in one file, app/data.json. The page also ships
// an embedded copy for opening it straight from disk; the two must agree,
// or the site would show different numbers depending on how it is opened.
function checkDataAgrees() {
  const dataPath = join(here, 'app', 'data.json');
  const embeddedPath = join(here, 'app', 'embedded-data.js');
  if (!existsSync(dataPath)) return fail('app/data.json is missing');
  if (!existsSync(embeddedPath)) return fail('app/embedded-data.js is missing — run `node tools/build.mjs`');
  let data;
  try {
    data = JSON.parse(readFileSync(dataPath, 'utf8'));
  } catch (error) {
    return fail('app/data.json does not parse: ' + error.message);
  }
  const embeddedText = readFileSync(embeddedPath, 'utf8');
  const match = embeddedText.match(/window\.__RUMAHLEDGER_EMBEDDED__ = (\{.*\});\s*$/s);
  if (!match) return fail('app/embedded-data.js holds no embedded data object');
  let embedded;
  try {
    embedded = JSON.parse(match[1]);
  } catch (error) {
    return fail('app/embedded-data.js does not parse: ' + error.message);
  }
  const same = JSON.stringify(data) === JSON.stringify(embedded) ||
    JSON.stringify(Object.keys(data).sort().map((k) => [k, data[k]])) ===
    JSON.stringify(Object.keys(embedded).sort().map((k) => [k, embedded[k]]));
  if (!same) return fail('embedded-data.js disagrees with app/data.json — run `node tools/build.mjs`');
  const spent = data.entries.reduce((sum, entry) => sum + entry.amount, 0);
  const income = data.income.reduce((sum, item) => sum + item.amount, 0);
  note('data.json parses: ' + data.entries.length + ' entries, ' + data.envelopes.length +
    ' envelopes, income ' + income.toFixed(2) + ', spent ' + spent.toFixed(2));
}

function checkIndex() {
  const indexPath = join(here, 'app', 'index.html');
  if (!existsSync(indexPath)) return fail('app/index.html is missing');
  const bytes = statSync(indexPath).size;
  if (bytes > INDEX_MAX_BYTES) return fail('app/index.html is ' + bytes + ' bytes, over the 1 MiB cap');
  note('app/index.html is ' + bytes + ' bytes');
}

function checkScreenshots() {
  const dir = join(here, 'screenshots');
  if (!existsSync(dir)) return fail('screenshots/ is missing');
  const files = readdirSync(dir).filter((name) => !name.startsWith('.')).sort();
  if (files.length < 3 || files.length > SCREENSHOT_MAX_COUNT) {
    return fail('screenshots/ holds ' + files.length + ' files, need 3 or 4');
  }
  for (const file of files) {
    const path = join(dir, file);
    const bytes = statSync(path).size;
    const ext = extname(file).toLowerCase();
    if (ext !== '.png' && ext !== '.jpg' && ext !== '.jpeg') return fail('screenshot ' + file + ' is not a PNG or JPEG');
    if (bytes > SCREENSHOT_MAX_BYTES) return fail('screenshot ' + file + ' is ' + bytes + ' bytes, over the 256 KiB cap');
    note('screenshot ' + file + ' is ' + bytes + ' bytes');
  }
}

function countAppFiles(dir, seen) {
  let files = 0;
  let bytes = 0;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) {
      const sub = countAppFiles(path, seen);
      files += sub.files;
      bytes += sub.bytes;
    } else if (stat.isFile()) {
      files += 1;
      bytes += stat.size;
    }
  }
  return { files, bytes };
}

// ---- hand-in ----

function handIn() {
  checkDataAgrees();
  checkIndex();
  checkScreenshots();

  const appStats = countAppFiles(join(here, 'app'), new Set());
  if (appStats.files > APP_MAX_FILES) fail('app/ holds ' + appStats.files + ' files, over the 993 cap');
  if (appStats.bytes > APP_MAX_BYTES) fail('app/ is ' + appStats.bytes + ' bytes, over the 16 MiB cap');
  note('app/ holds ' + appStats.files + ' files, ' + appStats.bytes + ' bytes in all');

  if (failures.length > 0) {
    console.error('hand-in refused: ' + failures.length + ' check(s) failed');
    process.exit(1);
  }

  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'app'), join(out, 'app'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }

  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, {
      text_max_bytes: 163840,
      screenshots: { max: SCREENSHOT_MAX_COUNT, max_bytes: SCREENSHOT_MAX_BYTES },
      app_max_files: APP_MAX_FILES,
      app_max_bytes: APP_MAX_BYTES,
    }),
  );

  const dossierBytes = statSync(join(out, 'dossier.json')).size;
  console.log('handed in to ' + out + ': app/ (' + appStats.files + ' files), screenshots/, dossier.json (' + dossierBytes + ' bytes)');
}

handIn();
