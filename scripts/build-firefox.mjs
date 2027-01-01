#!/usr/bin/env node
/*
 * TinyTranslate — Firefox build script (dependency-free).
 *
 * Assembles a ready-to-load Firefox extension folder in dist/firefox/ from
 * manifest.firefox.json and the runtime files, then zips it for AMO as
 * dist/tiny-translate-firefox-v<version>.zip (skipped if the `zip` binary is
 * not available).
 *
 * Usage: node scripts/build-firefox.mjs
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(DIST, 'firefox');

// Everything the extension needs at runtime (docs, tests and previews excluded).
const RUNTIME_DIRS = [
  'background',
  'content',
  'engine',
  'fonts',
  'icons',
  'models',
  'offscreen',
  'options',
  'popup',
  'shared',
  'voice',
];
const RUNTIME_FILES = ['LICENSE', 'LICENSE-tinytranslate.txt'];

function fail(message) {
  console.error('build-firefox: ' + message);
  process.exit(1);
}

function readManifest() {
  const file = path.join(ROOT, 'manifest.firefox.json');
  if (!fs.existsSync(file)) fail('manifest.firefox.json not found');
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    fail('manifest.firefox.json is not valid JSON: ' + err.message);
  }
}

function sanityCheck(manifest) {
  if (manifest.manifest_version !== 3) fail('manifest.firefox.json must be Manifest V3');
  if ('minimum_chrome_version' in manifest) fail('minimum_chrome_version must not be in the Firefox manifest');
  if ((manifest.permissions || []).includes('offscreen')) fail('the "offscreen" permission must not be in the Firefox manifest');
  const scripts = manifest.background && manifest.background.scripts;
  if (!Array.isArray(scripts) || !scripts.length) fail('background.scripts is missing from manifest.firefox.json');
  if (manifest.background.service_worker) fail('background.service_worker must not be in the Firefox manifest');
  const gecko = manifest.browser_specific_settings && manifest.browser_specific_settings.gecko;
  if (!gecko || !gecko.id) fail('browser_specific_settings.gecko.id is missing');
  for (const file of [...scripts, manifest.action?.default_popup, manifest.options_ui?.page].filter(Boolean)) {
    if (!fs.existsSync(path.join(ROOT, file))) fail('file referenced by the manifest is missing: ' + file);
  }
}

function copyRuntime(outDir) {
  const skip = (src) => {
    const base = path.basename(src);
    return base === '.DS_Store' || base === '._' || base.startsWith('._');
  };
  for (const dir of RUNTIME_DIRS) {
    const from = path.join(ROOT, dir);
    if (!fs.existsSync(from)) fail('runtime directory is missing: ' + dir);
    fs.cpSync(from, path.join(outDir, dir), { recursive: true, filter: (src) => !skip(src) });
  }
  for (const file of RUNTIME_FILES) {
    const from = path.join(ROOT, file);
    if (fs.existsSync(from)) fs.copyFileSync(from, path.join(outDir, file));
  }
  fs.copyFileSync(path.join(ROOT, 'manifest.firefox.json'), path.join(outDir, 'manifest.json'));
}

function zipForAmo(version) {
  const zipPath = path.join(DIST, `tiny-translate-firefox-v${version}.zip`);
  fs.rmSync(zipPath, { force: true });
  const res = spawnSync('zip', ['-r', '-X', '-q', zipPath, '.', '-x', '*.DS_Store', '*/._*'], {
    cwd: OUT,
    stdio: 'inherit',
  });
  if (res.error || res.status !== 0) {
    console.warn('build-firefox: could not create zip (is the `zip` command installed?) — folder build is still usable.');
    fs.rmSync(zipPath, { force: true });
    return null;
  }
  return zipPath;
}

function dirSize(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    total += entry.isDirectory() ? dirSize(full) : fs.statSync(full).size;
  }
  return total;
}

const manifest = readManifest();
sanityCheck(manifest);

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
copyRuntime(OUT);

const mb = (dirSize(OUT) / (1024 * 1024)).toFixed(1);
console.log(`build-firefox: wrote dist/firefox (TinyTranslate ${manifest.version}, ${mb} MB)`);

const zipPath = zipForAmo(manifest.version);
if (zipPath) console.log('build-firefox: wrote ' + path.relative(ROOT, zipPath));
