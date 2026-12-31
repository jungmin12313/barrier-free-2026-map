import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

/**
 * Load .env into process.env without overriding variables already provided
 * by the shell or CI environment (e.g. GitHub Actions Secrets).
 */
function loadDotEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

function escapeJsSingleQuoted(val) {
  return String(val)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/</g, '\\x3C');
}

loadDotEnv(path.join(rootDir, '.env'));

const srcHtmlPath = path.join(rootDir, 'src', 'index.html');
const srcTokensPath = path.join(rootDir, 'src', 'tokens.css');
const srcIconsDir = path.join(rootDir, 'src', 'icons');
const srcDataDir = path.join(rootDir, 'src', 'data');
const srcAssetsDir = path.join(rootDir, 'src', 'assets');
const srcSurveyDir = path.join(rootDir, 'src', 'survey');
const srcGuidebookDir = path.join(rootDir, 'src', 'guidebook');
const srcAboutDir = path.join(rootDir, 'src', 'about');
const srcLeafletDir = path.join(rootDir, 'src', 'leaflet');
const srcFaviconPath = path.join(rootDir, 'src', 'favicon.svg');
const srcFaviconPngPath = path.join(rootDir, 'src', 'favicon.png');
const srcAppleIconPath = path.join(rootDir, 'src', 'apple-touch-icon.png');
const srcSurveyConfigPath = path.join(rootDir, 'src', 'survey', 'config.js');
const srcPlaceExtraPath = path.join(rootDir, 'src', 'data', 'place_extra.json');
const srcPhotoSlotsPath = path.join(rootDir, 'src', 'guidebook', 'data', 'photo_slots.json');
const srcSnapshotPath = path.join(rootDir, 'src', 'data', 'public_snapshot.json');
const distDir = path.join(rootDir, 'dist');
const distHtmlPath = path.join(distDir, 'index.html');
const distTokensPath = path.join(distDir, 'tokens.css');
const distIconsDir = path.join(distDir, 'icons');
const distDataDir = path.join(distDir, 'data');
const distAssetsDir = path.join(distDir, 'assets');
const distSurveyDir = path.join(distDir, 'survey');
const distGuidebookDir = path.join(distDir, 'guidebook');
const distAboutDir = path.join(distDir, 'about');
const distLeafletDir = path.join(distDir, 'leaflet');
const distFaviconPath = path.join(distDir, 'favicon.svg');
const distFaviconPngPath = path.join(distDir, 'favicon.png');
const distAppleIconPath = path.join(distDir, 'apple-touch-icon.png');
const distSnapshotPath = path.join(distDir, 'data', 'public_snapshot.json');
const nojekyllPath = path.join(distDir, '.nojekyll');

// A3 strict allowlist of public measured fields
const SNAPSHOT_ALLOWED_FIELDS = new Set([
  'entry_step_cm',
  'entry_ramp',
  'max_slope_deg',
  'entry_ramp_slope',
  'entry_door_type',
  'entry_door_width_cm',
  'elevator_door_cm',
  'elevator_size',
  'path_min_width_cm',
  'floor_surface',
  'toilet_location',
  'toilet_door_width_cm',
  'toilet_turn_150',
  'toilet_features',
  'wheelchair_rental',
  'fee_disabled',
  'discount_proof',
  'staff_support'
]);

const ENUM_VALUE_MAP = {
  yes: '있음',
  no: '없음',
  partial: '일부',
  unknown: '미확인'
};

function readWebappUrl() {
  if (process.env.SURVEY_WEBAPP_URL) return process.env.SURVEY_WEBAPP_URL.trim();
  if (!fs.existsSync(srcSurveyConfigPath)) return '';
  const cfgTxt = fs.readFileSync(srcSurveyConfigPath, 'utf8');
  const m = cfgTxt.match(/WEBAPP_URL:\s*['"]([^'"]+)['"]/);
  return m ? m[1].trim() : '';
}

function extractDriveId(url) {
  if (!url) return '';
  const m = String(url).match(/[?&]id=([^&]+)/) || String(url).match(/\/d\/([^/]+)/);
  return m ? m[1] : '';
}

function normalizeMeasureValue(raw) {
  if (raw === null || raw === undefined) return '';
  const s = String(raw).trim();
  if (!s) return '';
  const lower = s.toLowerCase();
  if (ENUM_VALUE_MAP[lower]) return ENUM_VALUE_MAP[lower];
  if (s.includes('|')) {
    return s
      .split('|')
      .map((part) => {
        const p = part.trim();
        return ENUM_VALUE_MAP[p.toLowerCase()] || p;
      })
      .filter(Boolean)
      .join(' · ');
  }
  return s;
}

function sanitizeCaption(rawCaption, placeTitle) {
  let c = String(rawCaption || '').trim();
  // A2: strip everything from "· 드라이브 원본" / "드라이브 원본" onward
  c = c.replace(/\s*·?\s*드라이브\s*원본[\s\S]*$/i, '');
  // Defensive cleanup for any leftover path, filename, IMG_, or 드라이브 token
  c = c.replace(/\S*\/\S*/g, '');
  c = c.replace(/\S*\.(?:jpe?g|png|webp|heic)\b/gi, '');
  c = c.replace(/\bIMG_\S*/gi, '');
  c = c.replace(/드라이브/gi, '');
  c = c.replace(/^[\s·\-_/]+|[\s·\-_/]+$/g, '').replace(/\s{2,}/g, ' ').trim();
  if (!c) return `${placeTitle} 사진`;
  return c;
}

async function generatePublicSnapshot() {
  const webappUrl = readWebappUrl();
  const extraJson = fs.existsSync(srcPlaceExtraPath)
    ? JSON.parse(fs.readFileSync(srcPlaceExtraPath, 'utf8'))
    : { places: {} };
  const slotsJson = fs.existsSync(srcPhotoSlotsPath)
    ? JSON.parse(fs.readFileSync(srcPhotoSlotsPath, 'utf8'))
    : {};
  const excludeSet = new Set(Array.isArray(slotsJson.exclude) ? slotsJson.exclude.map(String) : []);
  const publicPlaceIds = Object.keys(extraJson.places || {});

  if (!webappUrl) {
    console.warn('[build] WEBAPP_URL empty; keeping existing public_snapshot.json if available.');
    return;
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const sep = webappUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${webappUrl}${sep}action=bundle`, { method: 'GET', signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bundle = await res.json();

    const recordsOut = {};
    const rawRecords = (bundle && bundle.records) || {};
    for (const pid of publicPlaceIds) {
      const placeInfo = extraJson.places[pid];
      if (!placeInfo || placeInfo.no_survey_record) continue;
      const srcRec = rawRecords[pid];
      if (!srcRec || typeof srcRec !== 'object') continue;
      const filtered = {};
      for (const [k, v] of Object.entries(srcRec)) {
        if (!SNAPSHOT_ALLOWED_FIELDS.has(k)) continue;
        const valRaw = v && typeof v === 'object' ? v.value : v;
        const norm = normalizeMeasureValue(valRaw);
        if (norm) filtered[k] = norm;
      }
      if (Object.keys(filtered).length > 0) {
        recordsOut[pid] = filtered;
      }
    }

    const photosOut = [];
    const seenUrls = new Set();
    const rawPhotos = Array.isArray(bundle && bundle.photos) ? bundle.photos : [];
    for (const ph of rawPhotos) {
      if (!ph || !ph.place_id || !ph.url) continue;
      if (!extraJson.places[ph.place_id]) continue;
      if (extraJson.places[ph.place_id].no_survey_record) continue;
      const driveId = String(ph.file_id || extractDriveId(ph.url) || '').trim();
      if (driveId && excludeSet.has(driveId)) continue;
      const cleanUrl = String(ph.url).trim();
      if (seenUrls.has(cleanUrl)) continue;
      seenUrls.add(cleanUrl);
      const title = extraJson.places[ph.place_id].title || ph.place_id;
      photosOut.push({
        place_id: ph.place_id,
        url: cleanUrl,
        caption: sanitizeCaption(ph.caption, title)
      });
    }

    const snapshot = {
      generated_at: new Date().toISOString(),
      records: recordsOut,
      photos: photosOut
    };
    const serialized = JSON.stringify(snapshot, null, 2);
    fs.mkdirSync(path.dirname(srcSnapshotPath), { recursive: true });
    fs.writeFileSync(srcSnapshotPath, serialized, 'utf8');
    console.log(
      `[build] Generated public_snapshot.json (${Buffer.byteLength(serialized, 'utf8')} bytes, ` +
      `${Object.keys(recordsOut).length} places, ${photosOut.length} photos).`
    );
  } catch (err) {
    console.warn(`[build] Warning: failed to refresh public_snapshot.json (${err.message}); keeping previous snapshot.`);
  } finally {
    clearTimeout(timer);
  }
}

if (!fs.existsSync(srcHtmlPath)) {
  console.error(`[build] Source file missing: ${srcHtmlPath}`);
  process.exit(1);
}

const apiKey = (process.env.GOOGLE_MAPS_API_KEY || '').trim();
const mapId = (process.env.GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID').trim() || 'DEMO_MAP_ID';
const mapTypeRaw = (process.env.DEFAULT_MAP_TYPE || 'roadmap').trim();
const defaultMapType = mapTypeRaw === 'hybrid' ? 'hybrid' : 'roadmap';

let html = fs.readFileSync(srcHtmlPath, 'utf8');
html = html
  .replaceAll('__GOOGLE_MAPS_API_KEY__', escapeJsSingleQuoted(apiKey))
  .replaceAll('__GOOGLE_MAPS_MAP_ID__', escapeJsSingleQuoted(mapId))
  .replaceAll('__DEFAULT_MAP_TYPE__', escapeJsSingleQuoted(defaultMapType));

await generatePublicSnapshot();

fs.mkdirSync(distDir, { recursive: true });
fs.writeFileSync(distHtmlPath, html, 'utf8');
fs.writeFileSync(nojekyllPath, '', 'utf8');
if (fs.existsSync(srcTokensPath)) {
  fs.copyFileSync(srcTokensPath, distTokensPath);
  console.log('[build] Copied src/tokens.css -> dist/tokens.css.');
}
if (fs.existsSync(srcFaviconPath)) {
  fs.copyFileSync(srcFaviconPath, distFaviconPath);
}
if (fs.existsSync(srcFaviconPngPath)) {
  fs.copyFileSync(srcFaviconPngPath, distFaviconPngPath);
}
if (fs.existsSync(srcAppleIconPath)) {
  fs.copyFileSync(srcAppleIconPath, distAppleIconPath);
}
fs.rmSync(distIconsDir, { recursive: true, force: true });
if (fs.existsSync(srcIconsDir)) {
  fs.cpSync(srcIconsDir, distIconsDir, { recursive: true });
  console.log('[build] Copied src/icons/ -> dist/icons/.');
}
fs.rmSync(distDataDir, { recursive: true, force: true });
if (fs.existsSync(srcDataDir)) {
  fs.cpSync(srcDataDir, distDataDir, { recursive: true });
  console.log('[build] Copied src/data/ -> dist/data/.');
}
if (fs.existsSync(srcSnapshotPath) && !fs.existsSync(distSnapshotPath)) {
  fs.mkdirSync(path.dirname(distSnapshotPath), { recursive: true });
  fs.copyFileSync(srcSnapshotPath, distSnapshotPath);
}
if (fs.existsSync(srcAssetsDir)) {
  fs.cpSync(srcAssetsDir, distAssetsDir, { recursive: true });
}
fs.rmSync(distSurveyDir, { recursive: true, force: true });
if (fs.existsSync(srcSurveyDir)) {
  fs.cpSync(srcSurveyDir, distSurveyDir, { recursive: true });
  console.log('[build] Copied src/survey/ -> dist/survey/.');
}
fs.rmSync(distGuidebookDir, { recursive: true, force: true });
if (fs.existsSync(srcGuidebookDir)) {
  fs.cpSync(srcGuidebookDir, distGuidebookDir, { recursive: true });
  console.log('[build] Copied src/guidebook/ -> dist/guidebook/.');
}
fs.rmSync(distAboutDir, { recursive: true, force: true });
if (fs.existsSync(srcAboutDir)) {
  fs.cpSync(srcAboutDir, distAboutDir, { recursive: true });
  console.log('[build] Copied src/about/ -> dist/about/.');
}
fs.rmSync(distLeafletDir, { recursive: true, force: true });
if (fs.existsSync(srcLeafletDir)) {
  fs.cpSync(srcLeafletDir, distLeafletDir, { recursive: true });
  console.log('[build] Copied src/leaflet/ -> dist/leaflet/.');
}

if (apiKey) {
  console.log('[build] dist/index.html built with GOOGLE_MAPS_API_KEY injected (value hidden).');
} else {
  console.warn(
    '[build] Warning: GOOGLE_MAPS_API_KEY is empty. Built dist/index.html in MapLibre/3D Canvas fallback mode.'
  );
}
console.log(`[build] mapId=${mapId}, defaultMapType=${defaultMapType}`);
