import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const exportDir = path.join(distDir, 'guidebook', 'export');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp'
};

const A3_WIDTH_MM = 420;
const A3_HEIGHT_MM = 297;
const CSS_WIDTH = Math.round((A3_WIDTH_MM * 96) / 25.4);   // 1587px
const CSS_HEIGHT = Math.round((A3_HEIGHT_MM * 96) / 25.4); // 1123px
const EXPORT_W = 4961; // 300 dpi
const EXPORT_H = 3508; // 300 dpi
const SCALE = EXPORT_W / ((A3_WIDTH_MM * 96) / 25.4);

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
      let filePath = path.resolve(distDir, rel);
      if (!filePath.startsWith(distDir)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function findBrowserExecutable() {
  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
      ]
    : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

async function tryPlaywrightExport(url) {
  let pw;
  try {
    pw = await import('playwright');
  } catch {
    return false;
  }
  const browser = await pw.chromium.launch();
  try {
    const context = await browser.newContext({
      viewport: { width: CSS_WIDTH, height: CSS_HEIGHT },
      deviceScaleFactor: SCALE
    });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForSelector('.sheet', { timeout: 15000 });
    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      await Promise.all(Array.from(document.images).map((img) => (
        img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; img.onerror = r; })
      )));
    });
    await page.waitForTimeout(300);

    const outSheet = page.locator('.sheet[data-side="outside"]');
    const inSheet = page.locator('.sheet[data-side="inside"]');
    await outSheet.screenshot({ path: path.join(exportDir, 'leaflet_outside.png') });
    await inSheet.screenshot({ path: path.join(exportDir, 'leaflet_inside.png') });
    await page.pdf({
      path: path.join(exportDir, 'leaflet_A3_duplex.pdf'),
      width: '420mm',
      height: '297mm',
      printBackground: true,
      margin: { top: '0', right: '0', bottom: '0', left: '0' }
    });
    return true;
  } finally {
    await browser.close();
  }
}

async function cdpExport(url) {
  const exe = findBrowserExecutable();
  if (!exe) {
    throw new Error('Playwright Node package is not installed and no Chrome/Edge executable was found.');
  }

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bf2026-export-'));
  const proc = spawn(
    exe,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      'about:blank'
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  );

  const wsUrl = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for Chrome DevTools endpoint')), 15000);
    let stderrBuf = '';
    proc.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString('utf8');
      const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Browser exited early with code ${code}: ${stderrBuf}`));
    });
  });

  const portMatch = wsUrl.match(/:(\d+)\//);
  const debugPort = portMatch ? portMatch[1] : null;
  if (!debugPort) throw new Error(`Could not parse debug port from ${wsUrl}`);

  const listRes = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
  const targets = await listRes.json();
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  const pageWs = new WebSocket(pageTarget.webSocketDebuggerUrl);

  await new Promise((resolve, reject) => {
    pageWs.addEventListener('open', resolve);
    pageWs.addEventListener('error', reject);
  });

  let seq = 0;
  const pending = new Map();
  pageWs.addEventListener('message', (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
  });

  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    pageWs.send(JSON.stringify({ id, method, params }));
  });

  try {
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      width: CSS_WIDTH,
      height: CSS_HEIGHT,
      deviceScaleFactor: SCALE,
      mobile: false
    });
    await send('Page.navigate', { url });

    // Wait until both .sheet elements exist and fonts settle
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      const res = await send('Runtime.evaluate', {
        expression: 'document.querySelectorAll(".sheet").length',
        returnByValue: true
      });
      if (res.result && res.result.value >= 2) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    await send('Runtime.evaluate', {
      expression: 'Promise.all([document.fonts ? document.fonts.ready : Promise.resolve(), ...Array.from(document.images).map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })), new Promise(r => setTimeout(r, 500))])',
      awaitPromise: true
    });

    // Log per-panel overflow check (mm beyond 297mm)
    const ovRes = await send('Runtime.evaluate', {
      expression: 'Array.from(document.querySelectorAll(".pnl")).map((p, idx) => { const r = p.getBoundingClientRect(); let mx = r.top; p.querySelectorAll("*").forEach(e => { const st = getComputedStyle(e); if (st.display === "none" || st.visibility === "hidden") return; const b = e.getBoundingClientRect(); if (b.height > 0 && b.width > 0 && st.position !== "absolute") mx = Math.max(mx, b.bottom); }); return { idx: idx + 1, overflowMM: Math.round(((mx - r.bottom) * 25.4) / 96 * 10) / 10 }; })',
      returnByValue: true
    });
    const overflows = ovRes.result.value || [];
    console.log('[export] Panel overflow check (mm):', JSON.stringify(overflows));

    // Automated v14 acceptance checks
    const qaRes = await send('Runtime.evaluate', {
      expression: `(() => {
        const text = document.body.innerText || '';
        const ellipsisTextHits = (text.match(/…|\\.\\.\\./g) || []).length;
        const dateHits = text.match(/12\\.2[0-3]|12월|\\([일월화수목금토]\\)|\\d{1,2}\\.\\d{2}\\s+[일월화수목금토]/g) || [];
        const bannedHits = text.match(/만화박물관|2박\\s*3일|아파호텔|다목적\\s*화장실|간몬해협\\s*무장애\\s*코스|in KANMON|현장 인터뷰 기록 예정|관부페리/g) || [];
        const day2Cards = Array.from(document.querySelectorAll('.sheet[data-side="inside"] .pnl')[1].querySelectorAll('.v12-stop-card')).map(el => el.dataset.pid);
        let cssEllipsisCount = 0;
        document.querySelectorAll('.pnl *').forEach(el => {
          const st = getComputedStyle(el);
          if (st.textOverflow === 'ellipsis' || (st.webkitLineClamp && st.webkitLineClamp !== 'none')) cssEllipsisCount++;
        });
        const mapBoxes = Array.from(document.querySelectorAll('.v12-mapbox')).map(el => {
          const r = el.getBoundingClientRect();
          return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 };
        });
        const brokenImages = Array.from(document.images).filter(img => !img.complete || img.naturalWidth === 0).map(img => img.getAttribute('src'));
        let mapSizeDiffPx = 0;
        if (mapBoxes.length === 3) {
          const ws = mapBoxes.map(b => b.w);
          const hs = mapBoxes.map(b => b.h);
          mapSizeDiffPx = Math.max(Math.max(...ws) - Math.min(...ws), Math.max(...hs) - Math.min(...hs));
        }
        const insideMapPictos = document.querySelectorAll('.v12-map-legend svg[viewBox="0 0 24 24"]').length;
        const insideMapStatusHits = Array.from(document.querySelectorAll('.v12-map-legend')).filter(el => el.innerText.includes('있음')).length;
        // v14 #1: Pictogram legend ONLY 1 at bottom of inside DAY 1, 0 in outside sheet
        const legendBlocks = document.querySelectorAll('#pictogramLegendBlock');
        const day1Panel = document.querySelectorAll('.sheet[data-side="inside"] .pnl')[0];
        const outsideSheet = document.querySelector('.sheet[data-side="outside"]');
        const legendInDay1 = legendBlocks.length === 1 && !!(day1Panel && day1Panel.contains(legendBlocks[0]));
        const legendInOutside = outsideSheet ? outsideSheet.querySelectorAll('#pictogramLegendBlock').length : -1;
        // v14 #2: Voices block ALWAYS visible in print with 4 slots; screen-only hint hidden in print
        const voicesEl = document.getElementById('voicesBlock');
        const voicesBlockVisible = !!(voicesEl && getComputedStyle(voicesEl).display !== 'none');
        const voiceSlotCount = document.querySelectorAll('.v14-voice-slot').length;
        const voicesScreenOnlyVisible = Array.from(document.querySelectorAll('.voices-screen-only')).filter(el => getComputedStyle(el).display !== 'none').length;
        // Official Noto 👉 SVG loaded and 0 navy square hand icons
        const notoHandImgs = Array.from(document.querySelectorAll('img[src*="emoji_u1f449.svg"]'));
        const notoHandOk = notoHandImgs.length === 1 && notoHandImgs[0].complete && notoHandImgs[0].naturalWidth > 0;
        const oldNavyHandCount = Array.from(document.querySelectorAll('svg')).filter(s => s.innerHTML.includes('M5 10.5h7.2')).length;
        // Zero overlap between .v12-num-circle and .v12-move-pill
        let circlePillOverlaps = 0;
        const circles = Array.from(document.querySelectorAll('.v12-num-circle')).map(el => el.getBoundingClientRect());
        const pills = Array.from(document.querySelectorAll('.v12-move-pill')).map(el => el.getBoundingClientRect());
        for (const c of circles) {
          for (const p of pills) {
            if (c.right > p.left && c.left < p.right && c.bottom > p.top && c.top < p.bottom) circlePillOverlaps++;
          }
        }
        return {
          ellipsisTextHits, cssEllipsisCount, dateHits, bannedHits,
          day2Cards, mapBoxes, mapSizeDiffPx: Math.round(mapSizeDiffPx * 10) / 10,
          insideMapPictos, insideMapStatusHits, legendCount: legendBlocks.length, legendInDay1, legendInOutside,
          voicesBlockVisible, voiceSlotCount, voicesScreenOnlyVisible,
          notoHandOk, oldNavyHandCount, circlePillOverlaps, brokenImages
        };
      })()`,
      returnByValue: true
    });
    const qa = qaRes.result.value || {};
    console.log('[export] v14 DOM QA:', JSON.stringify(qa));

    // Check all 4 SVG map files for banned terms
    const svgDir = path.join(distDir, 'guidebook', 'assets', 'maps');
    const svgBanned = [];
    for (const f of ['day1_sea_route.svg', 'day2_kanmon.svg', 'day3_kokura.svg', 'back_tourmap.svg']) {
      const s = fs.readFileSync(path.join(svgDir, f), 'utf8');
      const m = s.match(/만화박물관|2박\s*3일|아파호텔|다목적\s*화장실|간몬해협\s*무장애\s*코스|in KANMON|현장 인터뷰 기록 예정|관부페리|…|\.\.\./g);
      if (m) svgBanned.push({ file: f, hits: m });
    }
    console.log('[export] v14 SVG QA:', JSON.stringify(svgBanned));

    const expectedDay2 = 'P04,P05,P08,P09,P11';
    const maxOv = Math.max(...overflows.map((o) => o.overflowMM), 0);
    if (
      maxOv > 0 ||
      qa.ellipsisTextHits > 0 ||
      qa.cssEllipsisCount > 0 ||
      (qa.dateHits && qa.dateHits.length > 0) ||
      (qa.bannedHits && qa.bannedHits.length > 0) ||
      (qa.day2Cards || []).join(',') !== expectedDay2 ||
      (qa.mapBoxes || []).length !== 3 ||
      qa.mapSizeDiffPx > 1 ||
      qa.insideMapPictos > 0 ||
      qa.insideMapStatusHits > 0 ||
      !qa.legendInDay1 ||
      qa.legendInOutside !== 0 ||
      !qa.voicesBlockVisible ||
      qa.voiceSlotCount !== 4 ||
      qa.voicesScreenOnlyVisible > 0 ||
      !qa.notoHandOk ||
      qa.oldNavyHandCount > 0 ||
      qa.circlePillOverlaps > 0 ||
      (qa.brokenImages && qa.brokenImages.length > 0) ||
      svgBanned.length > 0
    ) {
      console.warn('[export] WARNING: One or more v14 checks flagged issues!');
    } else {
      console.log('[export] ALL v14 automated checks PASSED.');
    }

    // Measure exact sheet bounding rects mapped by data-side
    const rectRes = await send('Runtime.evaluate', {
      expression: 'Array.from(document.querySelectorAll(".sheet")).map(el => { const r = el.getBoundingClientRect(); return { side: el.getAttribute("data-side") || "", x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height }; })',
      returnByValue: true
    });
    const rects = rectRes.result.value || [];
    if (rects.length < 2) throw new Error(`Expected 2 .sheet elements, got ${rects.length}`);

    for (const r of rects) {
      const outName = r.side === 'outside' ? 'leaflet_outside.png' : 'leaflet_inside.png';
      const shot = await send('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: true,
        clip: {
          x: r.x,
          y: r.y,
          width: r.width,
          height: r.height,
          scale: 1
        }
      });
      fs.writeFileSync(path.join(exportDir, outName), Buffer.from(shot.data, 'base64'));
    }

    const pdfRes = await send('Page.printToPDF', {
      paperWidth: A3_WIDTH_MM / 25.4,
      paperHeight: A3_HEIGHT_MM / 25.4,
      marginTop: 0,
      marginBottom: 0,
      marginLeft: 0,
      marginRight: 0,
      printBackground: true,
      preferCSSPageSize: true
    });
    fs.writeFileSync(path.join(exportDir, 'leaflet_A3_duplex.pdf'), Buffer.from(pdfRes.data, 'base64'));
  } finally {
    try { pageWs.close(); } catch {}
    try { proc.kill(); } catch {}
    await new Promise((r) => setTimeout(r, 300));
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

async function main() {
  if (!fs.existsSync(path.join(distDir, 'guidebook', 'index.html'))) {
    execFileSync(process.execPath, [path.join(__dirname, 'build.mjs')], { stdio: 'inherit', cwd: rootDir });
  }
  fs.mkdirSync(exportDir, { recursive: true });

  const { server, baseUrl } = await startStaticServer();
  const targetUrl = `${baseUrl}/guidebook/?mode=print`;
  console.log(`[export] Rendering ${targetUrl} ...`);

  try {
    const usedPw = await tryPlaywrightExport(targetUrl);
    if (!usedPw) {
      console.log('[export] Playwright package not found; using system Chrome/Edge CDP.');
      await cdpExport(targetUrl);
    }
    for (const f of ['leaflet_outside.png', 'leaflet_inside.png', 'leaflet_A3_duplex.pdf']) {
      const p = path.join(exportDir, f);
      const size = fs.statSync(p).size;
      console.log(`[export] Created ${p} (${(size / 1024).toFixed(1)} KB)`);
    }
  } finally {
    server.close();
  }
}

main().catch((err) => {
  console.error('[export] Failed:', err);
  process.exit(1);
});
