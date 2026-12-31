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
const distDir = path.join(rootDir, 'dist');
const distHtmlPath = path.join(distDir, 'index.html');
const distTokensPath = path.join(distDir, 'tokens.css');
const distIconsDir = path.join(distDir, 'icons');
const distDataDir = path.join(distDir, 'data');
const distAssetsDir = path.join(distDir, 'assets');
const distSurveyDir = path.join(distDir, 'survey');
const distGuidebookDir = path.join(distDir, 'guidebook');
const distAboutDir = path.join(distDir, 'about');
const nojekyllPath = path.join(distDir, '.nojekyll');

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

fs.mkdirSync(distDir, { recursive: true });
fs.writeFileSync(distHtmlPath, html, 'utf8');
fs.writeFileSync(nojekyllPath, '', 'utf8');
if (fs.existsSync(srcTokensPath)) {
  fs.copyFileSync(srcTokensPath, distTokensPath);
  console.log('[build] Copied src/tokens.css -> dist/tokens.css.');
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

if (apiKey) {
  console.log('[build] dist/index.html built with GOOGLE_MAPS_API_KEY injected (value hidden).');
} else {
  console.warn(
    '[build] Warning: GOOGLE_MAPS_API_KEY is empty. Built dist/index.html in MapLibre/3D Canvas fallback mode.'
  );
}
console.log(`[build] mapId=${mapId}, defaultMapType=${defaultMapType}`);
