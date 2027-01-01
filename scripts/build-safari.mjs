#!/usr/bin/env node
/*
 * TinyTranslate — Safari (macOS) build helper.
 *
 * Dependency-free Node script that:
 *   1. assembles dist/safari/ from the runtime files + manifest.safari.json
 *      (written as dist/safari/manifest.json),
 *   2. with --convert, runs `xcrun safari-web-extension-converter` to create a
 *      macOS-only Xcode project under build/safari-xcode/,
 *   3. with --build (implies --convert), runs `xcodebuild` and ad-hoc signs the
 *      result ("Sign to Run Locally", so App Sandbox entitlements are applied
 *      and Safari/pkd registers the extension).
 *
 * Nothing generated here is committed: dist/ and build/ are gitignored.
 *
 * Usage:
 *   node scripts/build-safari.mjs                 # assemble dist/safari only
 *   node scripts/build-safari.mjs --convert       # + generate Xcode project
 *   node scripts/build-safari.mjs --build         # + xcodebuild (Release, ad-hoc signed)
 *   node scripts/build-safari.mjs --clean --build # fresh build
 *
 * Options:
 *   --app-name <name>         App / scheme name (default: TinyTranslate)
 *   --bundle-identifier <id>  App bundle id (default: com.tinytranslate.TinyTranslate).
 *                             The extension gets "<id>.Extension", so the app id
 *                             must be a prefix of it or xcodebuild rejects the
 *                             embedded appex.
 *   --project-dir <dir>       Converter output dir (default: build/safari-xcode)
 *   --derived-data <dir>      xcodebuild derived data (default: build/safari-derived)
 *   --configuration <name>    Release (default) or Debug
 *   --clean                   Remove dist/safari and the generated build dirs first
 *   -h, --help                Show this help
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist', 'safari');

// Everything the extension needs at runtime. docs/, tests/, preview-*.html and
// the dev-only tests/preview tool are intentionally left out.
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
const RUNTIME_FILES = ['README.md', 'LICENSE', 'LICENSE-tinytranslate.txt'];

// The Safari background page hosts the engine itself (Safari has no offscreen
// API), so these must load in this order as classic scripts.
const SAFARI_BACKGROUND_SCRIPTS = [
  'shared/bidi.js',
  'shared/common.js',
  'shared/engine-pool.js',
  'offscreen/offscreen.js',
  'background/service-worker.js',
];

function parseArgs(argv) {
  const opts = {
    convert: false,
    build: false,
    clean: false,
    appName: 'TinyTranslate',
    bundleId: 'com.tinytranslate.TinyTranslate',
    projectDir: path.join('build', 'safari-xcode'),
    derivedData: path.join('build', 'safari-derived'),
    configuration: 'Release',
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      const value = argv[++i];
      if (!value || value.startsWith('--')) throw new Error(`Missing value for ${arg}`);
      return value;
    };
    if (arg === '--convert') opts.convert = true;
    else if (arg === '--build') opts.build = opts.convert = true;
    else if (arg === '--clean') opts.clean = true;
    else if (arg === '--app-name') opts.appName = next();
    else if (arg === '--bundle-identifier') opts.bundleId = next();
    else if (arg === '--project-dir') opts.projectDir = next();
    else if (arg === '--derived-data') opts.derivedData = next();
    else if (arg === '--configuration') opts.configuration = next();
    else if (arg === '-h' || arg === '--help') {
      const text = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
      const header = text.slice(text.indexOf('/*') + 2, text.indexOf('*/'));
      console.log(header.replace(/^ \* ?/gm, '').trim());
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  opts.projectDir = path.resolve(ROOT, opts.projectDir);
  opts.derivedData = path.resolve(ROOT, opts.derivedData);
  return opts;
}

function log(msg) {
  console.log(`[build-safari] ${msg}`);
}

function fail(msg) {
  console.error(`[build-safari] ERROR: ${msg}`);
  process.exit(1);
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    fail(`Cannot parse ${path.relative(ROOT, file)}: ${err.message}`);
  }
}

function run(cmd, args, { capture = false, cwd = ROOT } = {}) {
  return spawnSync(cmd, args, {
    cwd,
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    encoding: 'utf8',
  });
}

// ---------------------------------------------------------------------------
// 1. dist/safari
// ---------------------------------------------------------------------------
function validateSafariManifest(manifest) {
  const problems = [];
  if (manifest.manifest_version !== 3) problems.push('manifest_version must be 3');
  if (manifest.minimum_chrome_version) problems.push('minimum_chrome_version must not be set');
  if (manifest.browser_specific_settings) problems.push('browser_specific_settings must not be set');
  if (manifest.background && manifest.background.service_worker) {
    problems.push('background.service_worker must be replaced by background.scripts');
  }
  const scripts = (manifest.background && manifest.background.scripts) || [];
  if (scripts.join(',') !== SAFARI_BACKGROUND_SCRIPTS.join(',')) {
    problems.push(`background.scripts must be exactly:\n    ${SAFARI_BACKGROUND_SCRIPTS.join('\n    ')}`);
  }
  if ((manifest.permissions || []).includes('offscreen')) problems.push('permissions must not include "offscreen"');
  const csp = manifest.content_security_policy && manifest.content_security_policy.extension_pages;
  if (!csp || !/'wasm-unsafe-eval'/.test(csp)) problems.push("CSP must allow 'wasm-unsafe-eval'");
  if (problems.length) fail(`manifest.safari.json is out of sync:\n  - ${problems.join('\n  - ')}`);

  // Every file the manifest points at must exist in the assembled dist.
  const refs = [
    ...scripts,
    ...((manifest.content_scripts || []).flatMap((cs) => [...(cs.js || []), ...(cs.css || [])])),
    ...Object.values(manifest.icons || {}),
    ...Object.values((manifest.action && manifest.action.default_icon) || {}),
    manifest.action && manifest.action.default_popup,
    manifest.options_ui && manifest.options_ui.page,
    ...((manifest.web_accessible_resources || []).flatMap((w) => w.resources || [])),
  ].filter(Boolean);
  for (const ref of refs) {
    if (!fs.existsSync(path.join(DIST, ref))) fail(`manifest references a missing file: ${ref}`);
  }
}

function assembleDist() {
  const manifest = readJson(path.join(ROOT, 'manifest.safari.json'));
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });
  for (const dir of RUNTIME_DIRS) {
    const src = path.join(ROOT, dir);
    if (!fs.existsSync(src)) fail(`Missing runtime directory: ${dir}`);
    fs.cpSync(src, path.join(DIST, dir), {
      recursive: true,
      filter: (p) => !/(^|\/)(\.DS_Store|\._)/.test(path.relative(ROOT, p)),
    });
  }
  for (const file of RUNTIME_FILES) {
    fs.copyFileSync(path.join(ROOT, file), path.join(DIST, file));
  }
  fs.writeFileSync(path.join(DIST, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  validateSafariManifest(manifest);
  const size = dirSize(DIST);
  log(`Assembled dist/safari (${(size / 1024 / 1024).toFixed(1)} MiB, manifest from manifest.safari.json)`);
}

function dirSize(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    total += entry.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return total;
}

// ---------------------------------------------------------------------------
// 2. Xcode project via safari-web-extension-converter
// ---------------------------------------------------------------------------
function convert(opts) {
  log(`Converting dist/safari → ${path.relative(ROOT, opts.projectDir)}`);
  fs.rmSync(opts.projectDir, { recursive: true, force: true });
  fs.mkdirSync(opts.projectDir, { recursive: true });
  const res = run('xcrun', [
    'safari-web-extension-converter',
    DIST,
    '--project-location', opts.projectDir,
    '--app-name', opts.appName,
    '--bundle-identifier', opts.bundleId,
    '--swift',
    '--macos-only',
    '--copy-resources',
    '--no-open',
    '--no-prompt',
    '--force',
  ]);
  if (res.error) fail(`Cannot run safari-web-extension-converter: ${res.error.message}`);
  if (res.status !== 0) fail(`safari-web-extension-converter exited with code ${res.status}`);

  const project = findXcodeProject(opts.projectDir);
  if (!project) fail(`No .xcodeproj found under ${path.relative(ROOT, opts.projectDir)}`);
  verifyConvertedManifest(path.dirname(project), opts.appName);
  log(`Generated ${path.relative(ROOT, project)}`);
  return project;
}

function findXcodeProject(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name.endsWith('.xcodeproj')) return p;
    if (entry.isDirectory()) {
      const nested = findXcodeProject(p);
      if (nested) return nested;
    }
  }
  return null;
}

// The converter copies dist/safari into "<App> Extension/Resources/" and
// rewrites the manifest in place.  Confirm our Safari keys survived.
function verifyConvertedManifest(projectDir, appName) {
  const manifestPath = path.join(projectDir, `${appName} Extension`, 'Resources', 'manifest.json');
  if (!fs.existsSync(manifestPath)) fail(`Converted manifest not found at ${path.relative(ROOT, manifestPath)}`);
  const m = readJson(manifestPath);
  const checks = [
    ['background.scripts', (m.background && m.background.scripts || []).join(',') === SAFARI_BACKGROUND_SCRIPTS.join(',')],
    ['no service_worker', !(m.background && m.background.service_worker)],
    ['no offscreen permission', !(m.permissions || []).includes('offscreen')],
    ['no minimum_chrome_version', !('minimum_chrome_version' in m)],
    ['no browser_specific_settings', !('browser_specific_settings' in m)],
    ["CSP 'wasm-unsafe-eval'", /'wasm-unsafe-eval'/.test((m.content_security_policy && m.content_security_policy.extension_pages) || '')],
    ['host_permissions', Array.isArray(m.host_permissions) && m.host_permissions.length > 0],
    ['content_scripts', Array.isArray(m.content_scripts) && m.content_scripts.length > 0],
    ['web_accessible_resources', Array.isArray(m.web_accessible_resources) && m.web_accessible_resources.length > 0],
    ['commands', !!(m.commands && m.commands['translate-selection'] && m.commands['read-selection'])],
    ['action', !!(m.action && m.action.default_popup)],
    ['options_ui', !!(m.options_ui && m.options_ui.page)],
  ];
  const failed = checks.filter(([, ok]) => !ok).map(([name]) => name);
  if (failed.length) fail(`Converted manifest lost expected keys: ${failed.join(', ')}`);
  for (const script of SAFARI_BACKGROUND_SCRIPTS) {
    const file = path.join(path.dirname(manifestPath), script);
    if (!fs.existsSync(file)) fail(`Converted bundle is missing background script: ${script}`);
  }
  log(`Converted manifest OK: background.scripts (${m.background.scripts.length}), permissions [${m.permissions.join(', ')}], CSP "${m.content_security_policy.extension_pages}", commands/action/options_ui/host_permissions/content_scripts/web_accessible_resources kept`);
}

// ---------------------------------------------------------------------------
// 3. xcodebuild
// ---------------------------------------------------------------------------
function listSchemes(project) {
  const res = run('xcodebuild', ['-list', '-json', '-project', project], { capture: true });
  if (res.status !== 0) {
    process.stderr.write(res.stderr || res.stdout || '');
    fail('xcodebuild -list failed');
  }
  try {
    return JSON.parse(res.stdout).project.schemes || [];
  } catch (err) {
    fail(`Cannot parse xcodebuild -list output: ${err.message}`);
  }
}

function build(opts, project) {
  const schemes = listSchemes(project);
  if (!schemes.length) fail('The generated Xcode project has no schemes');
  const scheme = schemes.includes(opts.appName) ? opts.appName : schemes[0];
  log(`xcodebuild scheme "${scheme}" (available: ${schemes.join(', ')}), configuration ${opts.configuration}, ad-hoc signing`);
  const res = run('xcodebuild', [
    '-project', project,
    '-scheme', scheme,
    '-configuration', opts.configuration,
    '-destination', 'platform=macOS',
    '-derivedDataPath', opts.derivedData,
    'CODE_SIGN_STYLE=Manual',
    'CODE_SIGN_IDENTITY=-',
    'CODE_SIGNING_ALLOWED=YES',
    'CODE_SIGNING_REQUIRED=YES',
    'build',
  ]);
  if (res.error) fail(`Cannot run xcodebuild: ${res.error.message}`);
  if (res.status !== 0) fail(`xcodebuild failed with code ${res.status}`);
  const app = path.join(opts.derivedData, 'Build', 'Products', `${opts.configuration}`, `${opts.appName}.app`);
  log(`Build succeeded: ${path.relative(ROOT, app)}`);
  log('The app is ad-hoc signed ("Sign to Run Locally") and keeps its App Sandbox entitlements, which Safari/pkd needs to register the extension. To try it locally: open it once, then choose Safari › Develop › Allow Unsigned Extensions (newer builds: Safari › Settings › Developer) and enable TinyTranslate in Safari › Settings › Extensions.');

  // Package the app + install guide as the GitHub Release asset.
  const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.safari.json'), 'utf8')).version;
  const pkgDir = path.join(ROOT, 'dist', 'safari-package');
  const zipPath = path.join(ROOT, 'dist', `tiny-translate-safari-v${version}.zip`);
  fs.rmSync(pkgDir, { recursive: true, force: true });
  fs.mkdirSync(pkgDir, { recursive: true });
  fs.rmSync(zipPath, { force: true });
  const copy = run('cp', ['-R', app, pkgDir]);
  if (copy.status !== 0) fail('Cannot copy the built app into dist/safari-package');
  const guide = path.join(ROOT, 'docs', 'SAFARI-INSTALL.md');
  if (fs.existsSync(guide)) {
    fs.copyFileSync(guide, path.join(pkgDir, 'INSTALL-SAFARI.md'));
  }
  const zip = run('zip', ['-r', '-y', '-X', '-q', zipPath, `${opts.appName}.app`, 'INSTALL-SAFARI.md'], { cwd: pkgDir });
  if (zip.status !== 0) fail('Cannot create the Safari release zip (zip failed)');
  log(`Release zip: ${path.relative(ROOT, zipPath)}`);
  log('Attach this zip to the GitHub Release manually (GitHub-hosted macOS runners have not been starting for this repository).');
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    fail(err.message);
  }
  if (process.platform !== 'darwin' && (opts.convert || opts.build)) {
    fail('Safari conversion and xcodebuild require macOS.');
  }
  if (opts.clean) {
    log('Cleaning dist/safari, project dir and derived data');
    fs.rmSync(DIST, { recursive: true, force: true });
    fs.rmSync(opts.projectDir, { recursive: true, force: true });
    fs.rmSync(opts.derivedData, { recursive: true, force: true });
  }
  assembleDist();
  if (!opts.convert && !opts.build) {
    log('Done (dist only). Re-run with --convert or --build to generate/build the Xcode project.');
    return;
  }
  const project = convert(opts);
  if (!opts.build) {
    log(`Open it with: open "${path.relative(ROOT, project)}"`);
    return;
  }
  build(opts, project);
}

main();
