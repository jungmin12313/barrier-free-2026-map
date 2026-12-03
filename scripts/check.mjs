import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const errors = [];

function assert(condition, message) {
  if (!condition) {
    errors.push(message);
  }
}

function validateInlineScripts(htmlPath, label) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const scriptRegex = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  let count = 0;
  while ((match = scriptRegex.exec(html)) !== null) {
    count += 1;
    const code = match[1];
    try {
      new vm.Script(code, { filename: `${label}-script-${count}.js` });
    } catch (err) {
      errors.push(`[${label}] Inline script #${count} syntax error: ${err.message}`);
    }
  }
  assert(count > 0, `[${label}] No inline <script> blocks found.`);
}

// 1. Verify no plaintext Google API keys in tracked files
const trackedFilesToCheck = [
  'src/index.html',
  'scripts/build.mjs',
  'scripts/dev.mjs',
  'scripts/check.mjs',
  '.github/workflows/deploy.yml',
  '.env.example',
  'README.md',
  'package.json'
];
const apiKeyLeakRegex = /AIza[0-9A-Za-z\-_]{35}/;

for (const relPath of trackedFilesToCheck) {
  const fullPath = path.join(rootDir, relPath);
  assert(fs.existsSync(fullPath), `Missing expected file: ${relPath}`);
  if (fs.existsSync(fullPath)) {
    const content = fs.readFileSync(fullPath, 'utf8');
    assert(!apiKeyLeakRegex.test(content), `Potential plaintext Google Maps API key detected in ${relPath}`);
  }
}

// 2. Verify src/index.html requirements
const srcHtmlPath = path.join(rootDir, 'src', 'index.html');
if (fs.existsSync(srcHtmlPath)) {
  const srcHtml = fs.readFileSync(srcHtmlPath, 'utf8');

  assert(srcHtml.includes('__GOOGLE_MAPS_API_KEY__'), 'Missing __GOOGLE_MAPS_API_KEY__ placeholder in src/index.html');
  assert(srcHtml.includes('__GOOGLE_MAPS_MAP_ID__'), 'Missing __GOOGLE_MAPS_MAP_ID__ placeholder in src/index.html');
  assert(srcHtml.includes('__DEFAULT_MAP_TYPE__'), 'Missing __DEFAULT_MAP_TYPE__ placeholder in src/index.html');
  assert(srcHtml.includes('DAY_METADATA'), 'Missing DAY_METADATA in src/index.html');
  assert(srcHtml.includes('notesModal'), 'Missing notesModal in src/index.html');
  assert(srcHtml.includes('applyInverseDrag'), 'Missing applyInverseDrag in src/index.html');
  assert(srcHtml.includes('AdvancedMarkerElement'), 'Missing AdvancedMarkerElement in src/index.html');
  assert(srcHtml.includes('StreetViewPanorama'), 'Missing StreetViewPanorama in src/index.html');
  assert(srcHtml.includes('toggleGoogleMapType'), 'Missing toggleGoogleMapType in src/index.html');

  // Ensure all 15 waypoints exist
  for (let id = 1; id <= 15; id += 1) {
    const idRegex = new RegExp(`\\bid:\\s*${id}\\b`);
    assert(idRegex.test(srcHtml), `Missing waypoint id: ${id} in src/index.html`);
  }

  // Ensure production-unfriendly API UI/modals are completely removed
  const forbiddenTokens = [
    'btnApiSecurity',
    'apiModal',
    'openApiModal',
    'googleApiKeyInput',
    'gmaps_temp_key'
  ];
  for (const token of forbiddenTokens) {
    assert(!srcHtml.includes(token), `Forbidden API UI token "${token}" still present in src/index.html`);
  }

  validateInlineScripts(srcHtmlPath, 'src/index.html');
}

// 3. Verify dist/index.html syntax if built
const distHtmlPath = path.join(rootDir, 'dist', 'index.html');
assert(fs.existsSync(distHtmlPath), 'dist/index.html not found. Run "npm run build" first.');
if (fs.existsSync(distHtmlPath)) {
  validateInlineScripts(distHtmlPath, 'dist/index.html');
}

if (errors.length > 0) {
  console.error('[check] Verification failed:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log('[check] All security, structural, waypoint (1..15), and JS syntax checks passed.');
