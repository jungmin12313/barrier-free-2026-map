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
  'src/tokens.css',
  'src/data/hero.json',
  'src/data/place_extra.json',
  'src/data/photo_gallery.json',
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
  'src/guidebook/index.html',
  'src/about/index.html',
  'src/leaflet/index.html'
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
  assert(srcHtml.includes('placeModal'), 'Missing placeModal in src/index.html');
  assert(srcHtml.includes('applyInverseDrag'), 'Missing applyInverseDrag in src/index.html');
  assert(srcHtml.includes('AdvancedMarkerElement'), 'Missing AdvancedMarkerElement in src/index.html');
  assert(srcHtml.includes('StreetViewPanorama'), 'Missing StreetViewPanorama in src/index.html');
  assert(srcHtml.includes('toggleGoogleMapType'), 'Missing toggleGoogleMapType in src/index.html');
  assert(srcHtml.includes('./tokens.css'), 'Missing ./tokens.css link in src/index.html');

  // Ensure zero raw hex colors inside <style> blocks of src/index.html
  const styleBlocks = srcHtml.match(/<style[^>]*>([\s\S]*?)<\/style>/gi) || [];
  styleBlocks.forEach((blk, idx) => {
    const body = blk.replace(/<\/?style[^>]*>/gi, '');
    const hexMatch = body.match(/#[0-9a-fA-F]{3,8}\b/g);
    assert(!hexMatch, `Raw hex color(s) found inside src/index.html <style> #${idx + 1}: ${(hexMatch || []).join(', ')}`);
  });

  // Ensure all 9 v2 places exist in src/index.html or src/data/place_extra.json
  const extraPath = path.join(rootDir, 'src', 'data', 'place_extra.json');
  assert(fs.existsSync(extraPath), 'Missing src/data/place_extra.json');
  if (fs.existsSync(extraPath)) {
    const extraJson = JSON.parse(fs.readFileSync(extraPath, 'utf8'));
    const requiredIds = ['P03', 'P04', 'P05', 'P08', 'P09', 'P11', 'P12', 'P13', 'P17'];
    for (const pid of requiredIds) {
      assert(Boolean(extraJson.places && extraJson.places[pid]), `Missing ${pid} in src/data/place_extra.json`);
    }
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

// 2b. Verify src/about/index.html & v2.2 public-site rules
const srcAboutPath = path.join(rootDir, 'src', 'about', 'index.html');
const distAboutPath = path.join(rootDir, 'dist', 'about', 'index.html');
assert(fs.existsSync(srcAboutPath), 'Missing src/about/index.html');
assert(fs.existsSync(distAboutPath), 'Missing dist/about/index.html');
if (fs.existsSync(srcAboutPath)) {
  const aboutHtml = fs.readFileSync(srcAboutPath, 'utf8');
  assert(aboutHtml.includes('../tokens.css'), 'Missing ../tokens.css link in src/about/index.html');
  assert(aboutHtml.includes('모두의 내일'), 'Missing 모두의 내일 heading in src/about/index.html');
  assert(aboutHtml.includes('이 코스는 이렇게 조사했어요'), 'Missing process section in src/about/index.html');
  const aboutStyles = aboutHtml.match(/<style[^>]*>([\s\S]*?)<\/style>/gi) || [];
  aboutStyles.forEach((blk, idx) => {
    const body = blk.replace(/<\/?style[^>]*>/gi, '');
    const hexMatch = body.match(/#[0-9a-fA-F]{3,8}\b/g);
    assert(!hexMatch, `Raw hex color(s) found inside src/about/index.html <style> #${idx + 1}: ${(hexMatch || []).join(', ')}`);
  });
  validateInlineScripts(srcAboutPath, 'src/about/index.html');
}

// Ensure /survey/ and /guidebook/ have noindex and are never linked in public pages
const surveyIndexPath = path.join(rootDir, 'src', 'survey', 'index.html');
if (fs.existsSync(surveyIndexPath)) {
  const surveyHtml = fs.readFileSync(surveyIndexPath, 'utf8');
  assert(/name=["']robots["']\s+content=["']noindex["']/i.test(surveyHtml), 'Missing <meta name="robots" content="noindex"> in src/survey/index.html');
}
const guidebookIndexPath = path.join(rootDir, 'src', 'guidebook', 'index.html');
if (fs.existsSync(guidebookIndexPath)) {
  const gbHtml = fs.readFileSync(guidebookIndexPath, 'utf8');
  assert(/name=["']robots["']\s+content=["']noindex["']/i.test(gbHtml), 'Missing <meta name="robots" content="noindex"> in src/guidebook/index.html');
}
const expectedOgImage = 'https://jungmin12313.github.io/barrier-free-2026-map/assets/og-image.png';
for (const ogRel of ['src/index.html', 'src/about/index.html', 'src/leaflet/index.html']) {
  const ogFull = path.join(rootDir, ogRel);
  if (!fs.existsSync(ogFull)) continue;
  const ogTxt = fs.readFileSync(ogFull, 'utf8');
  assert(ogTxt.includes(`content="${expectedOgImage}`) , `Expected absolute og:image URL in ${ogRel}`);
}
for (const pubRel of ['src/index.html', 'src/about/index.html', 'src/leaflet/index.html', 'src/guidebook/index.html', 'src/guidebook/app.js']) {
  const pubFull = path.join(rootDir, pubRel);
  if (!fs.existsSync(pubFull)) continue;
  const pubTxt = fs.readFileSync(pubFull, 'utf8');
  assert(!/href=["'][^"']*survey\//i.test(pubTxt), `Forbidden link to /survey/ found in ${pubRel}`);
}
for (const pubRel of ['src/index.html', 'src/about/index.html', 'src/leaflet/index.html']) {
  const pubFull = path.join(rootDir, pubRel);
  if (!fs.existsSync(pubFull)) continue;
  const pubTxt = fs.readFileSync(pubFull, 'utf8');
  assert(!/href=["'][^"']*guidebook\//i.test(pubTxt), `Forbidden link to /guidebook/ found in ${pubRel}`);
}

// v2.3: Verify /leaflet/, favicon, OG assets, zero runtime Apps Script fetch, and sanitized public_snapshot.json
const srcLeafletPath = path.join(rootDir, 'src', 'leaflet', 'index.html');
const distLeafletPath = path.join(rootDir, 'dist', 'leaflet', 'index.html');
assert(fs.existsSync(srcLeafletPath), 'Missing src/leaflet/index.html');
assert(fs.existsSync(distLeafletPath), 'Missing dist/leaflet/index.html');
if (fs.existsSync(srcLeafletPath)) {
  const lHtml = fs.readFileSync(srcLeafletPath, 'utf8');
  const lStyles = lHtml.match(/<style[^>]*>([\s\S]*?)<\/style>/gi) || [];
  lStyles.forEach((blk, idx) => {
    const body = blk.replace(/<\/?style[^>]*>/gi, '');
    const hexMatch = body.match(/#[0-9a-fA-F]{3,8}\b/g);
    assert(!hexMatch, `Raw hex color(s) found inside src/leaflet/index.html <style> #${idx + 1}: ${(hexMatch || []).join(', ')}`);
  });
  validateInlineScripts(srcLeafletPath, 'src/leaflet/index.html');
}

if (fs.existsSync(srcHtmlPath)) {
  const idxTxt = fs.readFileSync(srcHtmlPath, 'utf8');
  assert(!/script\.google\.com/i.test(idxTxt), 'Runtime Apps Script URL must not appear in src/index.html');
  assert(!/action=bundle/i.test(idxTxt), 'Runtime ?action=bundle fetch must not appear in src/index.html');
}

for (const prefix of ['src', 'dist']) {
  assert(fs.existsSync(path.join(rootDir, prefix, 'favicon.svg')), `Missing ${prefix}/favicon.svg`);
  assert(fs.existsSync(path.join(rootDir, prefix, 'favicon.png')), `Missing ${prefix}/favicon.png`);
  assert(fs.existsSync(path.join(rootDir, prefix, 'apple-touch-icon.png')), `Missing ${prefix}/apple-touch-icon.png`);
  assert(fs.existsSync(path.join(rootDir, prefix, 'assets', 'og-image.png')), `Missing ${prefix}/assets/og-image.png`);
}

const allowedSnapshotFields = new Set([
  'entry_step_cm', 'entry_ramp', 'max_slope_deg', 'entry_ramp_slope',
  'entry_door_type', 'entry_door_width_cm', 'elevator_door_cm', 'elevator_size',
  'path_min_width_cm', 'floor_surface', 'toilet_location', 'toilet_door_width_cm',
  'toilet_turn_150', 'toilet_features', 'wheelchair_rental', 'fee_disabled',
  'discount_proof', 'staff_support'
]);
const forbiddenSnapshotKeys = new Set(['author', 'note', 'device_id', 'client_ts', 'server_ts', 'voices', 'one_line', 'tips', 'cautions']);
const snapshotPath = path.join(rootDir, 'dist', 'data', 'public_snapshot.json');
assert(fs.existsSync(snapshotPath), 'Missing dist/data/public_snapshot.json (run npm run build)');
if (fs.existsSync(snapshotPath)) {
  const snap = validateJsonFile('dist/data/public_snapshot.json');
  if (snap) {
    Object.keys(snap).forEach((k) => {
      assert(!forbiddenSnapshotKeys.has(k), `Forbidden top-level key "${k}" in public_snapshot.json`);
    });
    const recs = snap.records || {};
    Object.entries(recs).forEach(([pid, map]) => {
      Object.keys(map || {}).forEach((field) => {
        assert(allowedSnapshotFields.has(field), `Disallowed field "${field}" in public_snapshot.json records.${pid}`);
      });
    });
    const badCaptionRe = /(드라이브|\.jpg|\.JPG|IMG_|\/)/;
    (snap.photos || []).forEach((ph, idx) => {
      const cap = String(ph.caption || '');
      assert(!badCaptionRe.test(cap), `Unsanitized caption in public_snapshot.json photos[${idx}]: ${cap}`);
      Object.keys(ph || {}).forEach((k) => {
        assert(!forbiddenSnapshotKeys.has(k), `Forbidden photo key "${k}" in public_snapshot.json photos[${idx}]`);
      });
    });
  }
}

// Ensure legacy team names are removed from src/
const legacyTeamRe = /(전남대|내일\s*팀|['‘]내일['’]\s*팀|내일팀)/;
for (const relCheck of ['src/index.html', 'src/about/index.html', 'src/data/hero.json', 'src/survey/config.js', 'src/guidebook/app.js', 'src/guidebook/index.html']) {
  const fullCheck = path.join(rootDir, relCheck);
  if (!fs.existsSync(fullCheck)) continue;
  const txt = fs.readFileSync(fullCheck, 'utf8');
  assert(!legacyTeamRe.test(txt), `Legacy team name still found in ${relCheck}`);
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

// 6. Validate v2 tokens, icons (18 SVGs), logos, hero.json, and place_extra.json in src & dist
const v2Facilities = ['step-free', 'elevator', 'toilet', 'tactile', 'wheelchair-rental', 'discount'];
const v2States = ['yes', 'partial', 'none'];
for (const prefix of ['src', 'dist']) {
  assert(fs.existsSync(path.join(rootDir, prefix, 'tokens.css')), `Missing ${prefix}/tokens.css`);
  assert(fs.existsSync(path.join(rootDir, prefix, 'assets', 'logo_center.svg')), `Missing ${prefix}/assets/logo_center.svg`);
  assert(fs.existsSync(path.join(rootDir, prefix, 'assets', 'logo_center_white.svg')), `Missing ${prefix}/assets/logo_center_white.svg`);
  assert(fs.existsSync(path.join(rootDir, prefix, 'assets', 'logo_naeil.png')), `Missing ${prefix}/assets/logo_naeil.png`);
  assert(fs.existsSync(path.join(rootDir, prefix, 'assets', 'logo_naeil_white.png')), `Missing ${prefix}/assets/logo_naeil_white.png`);
  const hero = validateJsonFile(`${prefix}/data/hero.json`);
  assert(Boolean(hero && hero.title && hero.bgColor), `Invalid or missing ${prefix}/data/hero.json`);
  const extra = validateJsonFile(`${prefix}/data/place_extra.json`);
  assert(Boolean(extra && extra.places && Object.keys(extra.places).length === 9), `${prefix}/data/place_extra.json must contain 9 places`);
  const gallery = validateJsonFile(`${prefix}/data/photo_gallery.json`);
  assert(Boolean(gallery && gallery.places && Object.keys(gallery.places).length === 9), `${prefix}/data/photo_gallery.json must contain 9 place keys`);
  if (gallery && gallery.places) {
    Object.entries(gallery.places).forEach(([pid, arr]) => {
      assert(Array.isArray(arr), `${prefix}/data/photo_gallery.json places.${pid} must be an array`);
      (arr || []).forEach((ph, idx) => {
        assert(Boolean(ph && ph.url && ph.alt), `${prefix}/data/photo_gallery.json places.${pid}[${idx}] must have url and alt`);
      });
    });
  }
  for (const fac of v2Facilities) {
    for (const st of v2States) {
      assert(fs.existsSync(path.join(rootDir, prefix, 'icons', `${fac}--${st}.svg`)), `Missing ${prefix}/icons/${fac}--${st}.svg`);
    }
  }
}

if (errors.length > 0) {
  console.error('[check] Verification failed:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log('[check] All security, v2 token/asset, 9-place data, seed JSON, and JS syntax checks passed.');
