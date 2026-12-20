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
  'package.json',
  'apps-script/Code.gs',
  'src/survey/config.js',
  'src/survey/app.js',
  'src/survey/sw.js',
  'src/survey/index.html',
  'src/guidebook/app.js',
  'src/guidebook/index.html'
];
const apiKeyLeakRegex = /AIza[0-9A-Za-z\-_]{35}/;

for (const relPath of trackedFilesToCheck) {
  const fullPath = path.join(rootDir, relPath);
  if (!fs.existsSync(fullPath)) {
    if (relPath.startsWith('src/survey/') || relPath.startsWith('src/guidebook/') || relPath.startsWith('apps-script/')) {
      continue;
    }
    assert(false, `Missing expected file: ${relPath}`);
    continue;
  }
  const content = fs.readFileSync(fullPath, 'utf8');
  assert(!apiKeyLeakRegex.test(content), `Potential plaintext Google Maps API key detected in ${relPath}`);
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

// 4. Validate survey seed JSONs, manifest, and survey/guidebook JS syntax
function validateJsFile(relPath) {
  const fullPath = path.join(rootDir, relPath);
  if (!fs.existsSync(fullPath)) return false;
  const code = fs.readFileSync(fullPath, 'utf8');
  try {
    new vm.Script(code, { filename: relPath });
  } catch (err) {
    errors.push(`[${relPath}] JS syntax error: ${err.message}`);
  }
  return true;
}

function validateJsonFile(relPath) {
  const fullPath = path.join(rootDir, relPath);
  if (!fs.existsSync(fullPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  } catch (err) {
    errors.push(`[${relPath}] JSON parse error: ${err.message}`);
    return null;
  }
}

const seedFiles = ['places.json', 'items.json', 'pre_research.json', 'segments.json', 'ja_cards.json'];
for (const prefix of ['src/survey/seed', 'dist/survey/seed']) {
  for (const f of seedFiles) {
    const rel = `${prefix}/${f}`;
    const full = path.join(rootDir, rel);
    assert(fs.existsSync(full), `Missing seed JSON: ${rel}`);
    const data = validateJsonFile(rel);
    if (data !== null) {
      if (f === 'places.json') {
        assert(Array.isArray(data) && data.length === 19, `${rel} must contain 19 places`);
        assert(data.some((p) => p.place_id === 'P19'), `${rel} must contain P19 (기타큐슈 만화박물관)`);
      }
      if (f === 'items.json') assert(Array.isArray(data) && data.length === 77, `${rel} must contain 77 items`);
      if (f === 'ja_cards.json') assert(Array.isArray(data) && data.length === 6, `${rel} must contain 6 cards`);
      if (f === 'segments.json') assert(Array.isArray(data) && data.length > 0, `${rel} must be a non-empty array`);
      if (f === 'pre_research.json') assert(typeof data === 'object' && !Array.isArray(data) && Object.keys(data).length >= 19, `${rel} must contain >=19 place keys`);
    }
  }
}

for (const manifestRel of ['src/survey/manifest.webmanifest', 'dist/survey/manifest.webmanifest']) {
  if (fs.existsSync(path.join(rootDir, manifestRel))) {
    const m = validateJsonFile(manifestRel);
    if (m) {
      assert(m.display === 'standalone', `${manifestRel} display should be standalone`);
      assert(m.start_url === './', `${manifestRel} start_url must be relative "./"`);
    }
  }
}

for (const jsRel of [
  'src/survey/config.js',
  'src/survey/app.js',
  'src/survey/sw.js',
  'src/guidebook/app.js',
  'dist/survey/config.js',
  'dist/survey/app.js',
  'dist/survey/sw.js',
  'dist/guidebook/app.js'
]) {
  validateJsFile(jsRel);
}

// 5. Validate guidebook v3 data JSONs and SVG map assets
const mapAssets = ['day1_sea_route.svg', 'day2_kanmon.svg', 'day3_kokura.svg', 'back_tourmap.svg'];
for (const prefix of ['src/guidebook', 'dist/guidebook']) {
  for (const dataRel of ['data/day_meta.json', 'data/contacts.json']) {
    const rel = `${prefix}/${dataRel}`;
    assert(fs.existsSync(path.join(rootDir, rel)), `Missing guidebook data JSON: ${rel}`);
    const parsed = validateJsonFile(rel);
    if (parsed && dataRel === 'data/day_meta.json') {
      assert(parsed['1'] && parsed['2'] && parsed['3'], `${rel} must define keys "1", "2", "3"`);
    }
    if (parsed && dataRel === 'data/contacts.json') {
      assert(Array.isArray(parsed.qrs) && parsed.qrs.length === 2, `${rel} must define 2 QR entries`);
    }
  }
  for (const m of mapAssets) {
    const rel = `${prefix}/assets/maps/${m}`;
    assert(fs.existsSync(path.join(rootDir, rel)), `Missing guidebook map SVG: ${rel}`);
  }
  const handSvgRel = `${prefix}/assets/icons/emoji_u1f449.svg`;
  assert(fs.existsSync(path.join(rootDir, handSvgRel)), `Missing Noto Emoji hand SVG: ${handSvgRel}`);
  if (fs.existsSync(path.join(rootDir, handSvgRel))) {
    const svgTxt = fs.readFileSync(path.join(rootDir, handSvgRel), 'utf8');
    assert(svgTxt.includes('<svg'), `${handSvgRel} must contain valid <svg>`);
  }
}

if (errors.length > 0) {
  console.error('[check] Verification failed:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log('[check] All security, structural, waypoint (1..15), seed JSON, and JS syntax checks passed.');
