/* eslint-disable no-console */
(() => {
  'use strict';

  const CONFIG = window.BF2026_CONFIG || {
    WEBAPP_URL: '',
    HOST_ORG_NAME: '전남광주통합특별시 장애인재활협회',
    TEAM_NAME: '전남대학교 ‘내일’ 팀'
  };
  const BUNDLE_CACHE_KEY = 'bf2026_guidebook_last_bundle';

  // v10 strictly uses Navy #1c3561 + Orange #f08a00, Soft Yellow #fff3c4, Schedule Tag Yellow #ffe14d
  const NAVY = '#1c3561';
  const OR = '#f08a00';
  const YEL = '#fff3c4';
  const INK = '#1d2026';
  const SUB = '#4a5060';

  const IKEY = [
    ['step_free', 'step', '단차 없는 입구'],
    ['elevator', 'ev', '엘리베이터'],
    ['toilet', 'wc', '다목적 화장실'],
    ['tactile', 'tactile', '점자블록'],
    ['rental', 'rent', '휠체어 대여'],
    ['discount', 'disc', '장애인 할인']
  ];

  // Category colors preserved for the 6 pictograms per SPEC_v3_guidebook.md Section 1
  const ICOL = {
    wc: '#1e7a4c',
    ev: '#1e7a4c',
    step: '#1f63b0',
    rent: '#1f63b0',
    tactile: '#d9730d',
    disc: '#c23a54'
  };

  const GLY = {
    wc: '<circle cx="12" cy="4.6" r="2" fill="#fff"/><path d="M11 8v6h5l2 5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.2 11.2a5 5 0 1 0 6 6.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
    ev: '<rect x="5" y="3" width="14" height="18" rx="1.6" fill="none" stroke="#fff" stroke-width="2"/><path d="M9 10l3-3 3 3M9 14l3 3 3-3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    step: '<path d="M3 18h18" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="9" cy="13.5" r="3.4" fill="none" stroke="#fff" stroke-width="1.8"/><path d="M9 4v6h4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><path d="M15 15l4 0" stroke="#fff" stroke-width="1.8"/>',
    rent: '<circle cx="10" cy="15" r="5" fill="none" stroke="#fff" stroke-width="2"/><path d="M10 4v8h6l2 6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><text x="19" y="9" font-size="8" font-weight="900" fill="#fff" text-anchor="middle">貸</text>',
    tactile: '<g fill="#fff"><circle cx="7" cy="7" r="1.6"/><circle cx="12" cy="7" r="1.6"/><circle cx="17" cy="7" r="1.6"/><circle cx="7" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="17" cy="12" r="1.6"/><circle cx="7" cy="17" r="1.6"/><circle cx="12" cy="17" r="1.6"/><circle cx="17" cy="17" r="1.6"/></g>',
    disc: '<path d="M4 7h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4z" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path d="M10 15l4-6" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'
  };

  const SYM = {
    yes: ['○', '#1e7a4c'],
    partial: ['△', OR],
    no: ['✕', '#c23a54'],
    unknown: ['?', '#a3a9b3']
  };

  const DEFAULT_TONE = {
    P02: '#9fc4dc', P03: '#7f9fc0', P04: '#9fc4dc', P05: '#7fb6d4',
    P07: '#a9b9c9', P08: '#c98f6f', P09: '#a9b9cf', P11: '#bfae92',
    P12: '#9fb08a', P13: '#b9a6c9', P16: '#9fc4dc', P17: '#7f9fc0'
  };

  const DEFAULT_STAY = {
    P02: '90분', P03: '1박', P04: '120분', P05: '120분',
    P07: '5분', P08: '70분', P09: '60분', P11: '1박',
    P12: '150분', P13: '200분', P16: '30분', P17: '1박'
  };

  const FLAP_PLACES = [
    [1, 'P02', '부산항 국제여객터미널'],
    [1, 'P03', '부관훼리 (선내)'],
    [2, 'P04', '시모노세키항 국제터미널'],
    [2, 'P05', '카이쿄칸 수족관'],
    [2, 'P07', '가라토 → 모지코 연락선'],
    [2, 'P08', '모지코 레트로'],
    [2, 'P09', '카이쿄 유메타워'],
    [2, 'P11', '니시테츠 인 고쿠라'],
    [3, 'P12', '고쿠라성 · 정원'],
    [3, 'P13', '리버워크 기타큐슈']
  ];

  const FLAP_JA_PHRASES = [
    ['경사판을 부탁드립니다', 'スロープをお願いします'],
    ['엘리베이터는 어디예요?', 'エレベーターはどこですか？'],
    ['다목적 화장실은 어디예요?', '多目的トイレはどこですか？'],
    ['휠체어를 빌릴 수 있나요?', '車いすを借りられますか？']
  ];

  const CHK_ICON = `<svg viewBox="0 0 12 12" style="width:3.4mm;height:3.4mm;flex:none"><circle cx="6" cy="6" r="6" fill="${NAVY}"/><path d="M3.2 6.2l1.9 1.9 3.8-4" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const WARN_ICON = `<svg viewBox="0 0 12 12" style="width:3.4mm;height:3.4mm;flex:none"><circle cx="6" cy="6" r="6" fill="${OR}"/><circle cx="6" cy="3.3" r=".9" fill="#fff"/><path d="M6 5.3v3.8" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></svg>`;
  const WCH_ICON = '<svg viewBox="0 0 24 24" style="width:15mm;height:15mm"><circle cx="11" cy="3.6" r="2.2" fill="#1f63b0"/><path d="M10.5 7v6.5h6l2.6 6" fill="none" stroke="#1f63b0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.6 10.6a5.6 5.6 0 1 0 7 7" fill="none" stroke="#1f63b0" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const CAM_GLYPH = '<svg class="cam" viewBox="0 0 24 24"><path d="M4 8h3l2-2.6h6L17 8h3v11H4z" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.6" fill="none" stroke="#fff" stroke-width="1.5"/></svg>';

  /* -------------------- Utilities -------------------- */
  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function ic(k, s = 4.4) {
    const c = ICOL[k] || '#64748b';
    return `<svg viewBox="0 0 24 24" style="width:${s}mm;height:${s}mm;display:inline-block;vertical-align:middle;flex:none"><rect width="24" height="24" rx="3.6" fill="${c}"/>${GLY[k] || ''}</svg>`;
  }

  function slopePct(deg) {
    return Math.tan((deg * Math.PI) / 180) * 100;
  }

  function photoBox(url, caption, tone = '#9fc4dc', round = false) {
    const bg = `linear-gradient(160deg,${tone} 0%,${tone}cc 45%,#2d3b48 140%)`;
    const rad = round ? 'border-radius:50%;' : '';
    if (url) {
      return `<div class="v10-photo" style="${rad}background:${bg}"><img src="${esc(url)}" alt="${esc(caption)}" /></div>`;
    }
    return `<div class="v10-photo" style="${rad}background:${bg}">${CAM_GLYPH}<span style="padding:0 1.4mm">${esc(caption)}</span></div>`;
  }

  function fold(x) {
    return `<i class="fold" style="left:${x}mm"></i>`;
  }

  function h2(title, sub = '') {
    return `<div style="display:flex;align-items:flex-end;justify-content:space-between;border-bottom:.7mm solid ${NAVY};padding-bottom:1.2mm;margin-bottom:2mm"><b style="font-size:12pt;color:${NAVY}">${esc(title)}</b><span style="font-size:6pt;color:${SUB}">${esc(sub)}</span></div>`;
  }

  function schedTag(t) {
    if (!t) return '';
    return `<b style="display:inline-block;background:#ffe14d;color:${INK};border:.25mm solid #e0b800;font-size:6pt;padding:0 1mm;border-radius:.5mm;margin-right:.6mm">${esc(t)}</b>`;
  }

  /* -------------------- Compact Pure-JS QR Matrix Encoder (Byte Mode, ECC L, v1..6) -------------------- */
  const QR_SPEC = [
    null,
    { size: 21, data: 19, ecc: 7, blocks: 1, align: [] },
    { size: 25, data: 34, ecc: 10, blocks: 1, align: [6, 18] },
    { size: 29, data: 55, ecc: 15, blocks: 1, align: [6, 22] },
    { size: 33, data: 80, ecc: 20, blocks: 1, align: [6, 26] },
    { size: 37, data: 108, ecc: 26, blocks: 1, align: [6, 30] },
    { size: 41, data: 136, ecc: 18, blocks: 2, align: [6, 34] }
  ];

  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGenerator(deg) {
    let poly = [1];
    for (let i = 0; i < deg; i++) {
      const next = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, eccLen) {
    const gen = rsGenerator(eccLen);
    const res = new Uint8Array(data.length + eccLen);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 1; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  function bchFormat(fmt) {
    let d = fmt << 10;
    const g = 0x537;
    for (let i = 4; i >= 0; i--) {
      if (d & (1 << (i + 10))) d ^= g << i;
    }
    return ((fmt << 10) | d) ^ 0x5412;
  }

  function encodeQR(text) {
    const bytes = new TextEncoder().encode(text);
    let ver = 1;
    while (ver <= 6 && bytes.length + 2 > QR_SPEC[ver].data) ver++;
    if (ver > 6) ver = 6;
    const spec = QR_SPEC[ver];

    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    bytes.forEach((b) => pushBits(b, 8));
    pushBits(0, Math.min(4, spec.data * 8 - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);

    const dataBytes = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      dataBytes.push(byte);
    }
    const padBytes = [0xec, 0x11];
    while (dataBytes.length < spec.data) {
      dataBytes.push(padBytes[dataBytes.length % 2]);
    }

    const blockSize = Math.floor(spec.data / spec.blocks);
    const dataBlocks = [];
    const eccBlocks = [];
    for (let b = 0; b < spec.blocks; b++) {
      const slice = new Uint8Array(dataBytes.slice(b * blockSize, (b + 1) * blockSize));
      dataBlocks.push(slice);
      eccBlocks.push(rsRemainder(slice, spec.ecc));
    }
    const stream = [];
    for (let i = 0; i < blockSize; i++) {
      for (let b = 0; b < spec.blocks; b++) stream.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < spec.ecc; i++) {
      for (let b = 0; b < spec.blocks; b++) stream.push(eccBlocks[b][i]);
    }

    const n = spec.size;
    const mat = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
    const isFunc = Array.from({ length: n }, () => new Uint8Array(n));
    const setMod = (r, c, v, fn = true) => {
      if (r < 0 || c < 0 || r >= n || c >= n) return;
      mat[r][c] = v ? 1 : 0;
      if (fn) isFunc[r][c] = 1;
    };

    const drawFinder = (r, c) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const border = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setMod(r + dr, c + dc, inOuter && (border || inner), true);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, n - 7);
    drawFinder(n - 7, 0);

    for (let i = 0; i < spec.align.length; i++) {
      for (let j = 0; j < spec.align.length; j++) {
        const ar = spec.align[i];
        const ac = spec.align[j];
        if (isFunc[ar][ac]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setMod(ar + dr, ac + dc, dark, true);
          }
        }
      }
    }

    for (let i = 8; i < n - 8; i++) {
      setMod(6, i, i % 2 === 0, true);
      setMod(i, 6, i % 2 === 0, true);
    }
    setMod(n - 8, 8, true, true);

    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) setMod(8, i, 0, true);
      if (!isFunc[i][8]) setMod(i, 8, 0, true);
    }
    for (let i = 0; i < 8; i++) {
      setMod(8, n - 1 - i, 0, true);
      setMod(n - 1 - i, 8, 0, true);
    }

    const allBits = [];
    stream.forEach((byte) => {
      for (let i = 7; i >= 0; i--) allBits.push((byte >>> i) & 1);
    });
    let bitIdx = 0;
    let up = true;
    for (let col = n - 1; col >= 1; col -= 2) {
      if (col === 6) col -= 1;
      for (let step = 0; step < n; step++) {
        const r = up ? n - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (isFunc[r][c]) continue;
          let bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
          if ((r + c) % 2 === 0) bit ^= 1;
          mat[r][c] = bit;
        }
      }
      up = !up;
    }

    const fmt = bchFormat(0b01000);
    for (let i = 0; i < 6; i++) setMod(8, i, (fmt >>> i) & 1, true);
    setMod(8, 7, (fmt >>> 6) & 1, true);
    setMod(8, 8, (fmt >>> 7) & 1, true);
    setMod(7, 8, (fmt >>> 8) & 1, true);
    for (let i = 9; i < 15; i++) setMod(14 - i, 8, (fmt >>> i) & 1, true);
    for (let i = 0; i < 8; i++) setMod(n - 1 - i, 8, (fmt >>> i) & 1, true);
    for (let i = 8; i < 15; i++) setMod(8, n - 15 + i, (fmt >>> i) & 1, true);

    return mat;
  }

  function qrSVG(url, sizeMM = 19) {
    const mat = encodeQR(url);
    const n = mat.length;
    const border = 1;
    const total = n + border * 2;
    let d = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c] === 1) d += `M${c + border},${r + border}h1v1h-1z`;
      }
    }
    return `<svg viewBox="0 0 ${total} ${total}" style="width:${sizeMM}mm;height:${sizeMM}mm;display:block;margin:0 auto" shape-rendering="crispEdges" role="img" aria-label="${esc(url)} QR 코드"><rect width="${total}" height="${total}" fill="#fff"/><path d="${d}" fill="${INK}"/></svg>`;
  }

  /* -------------------- Data Loading (snapshot -> bundle -> seed + local IDB) -------------------- */
  async function readLocalSurveyIndexedDB() {
    if (!('indexedDB' in window)) return null;
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open('bf2026_survey_db');
        req.onerror = () => resolve(null);
        req.onupgradeneeded = (ev) => { ev.target.transaction.abort(); };
        req.onsuccess = () => {
          const idb = req.result;
          if (!idb.objectStoreNames.contains('cache')) {
            idb.close();
            resolve(null);
            return;
          }
          const tx = idb.transaction('cache', 'readonly');
          const store = tx.objectStore('cache');
          const keys = ['meta', 'local_records', 'local_photos', 'local_voices', 'local_segments', 'bundle'];
          const out = {};
          keys.forEach((k) => {
            const r = store.get(k);
            r.onsuccess = () => { if (r.result) out[k] = r.result.value; };
          });
          tx.oncomplete = () => { idb.close(); resolve(out); };
          tx.onerror = () => { idb.close(); resolve(null); };
        };
      } catch (_e) {
        resolve(null);
      }
    });
  }

  async function loadSeedData() {
    const [places, items, preResearch, segments, jaCards] = await Promise.all([
      fetch('../survey/seed/places.json').then((r) => r.json()),
      fetch('../survey/seed/items.json').then((r) => r.json()),
      fetch('../survey/seed/pre_research.json').then((r) => r.json()),
      fetch('../survey/seed/segments.json').then((r) => r.json()),
      fetch('../survey/seed/ja_cards.json').then((r) => r.json())
    ]);
    return {
      places, items, pre_research: preResearch, segments, ja_cards: jaCards,
      records: {}, photos: [], voices: []
    };
  }

  async function loadGuidebookMeta() {
    const [dayMeta, contacts] = await Promise.all([
      fetch('./data/day_meta.json').then((r) => r.json()),
      fetch('./data/contacts.json').then((r) => r.json())
    ]);
    return { dayMeta, contacts };
  }

  function mergeLocalIntoBundle(bundle, local) {
    if (!local) return bundle;
    if (local.bundle && Array.isArray(local.bundle.places) && !bundle.updated_at) {
      bundle = Object.assign({}, bundle, local.bundle);
    }
    if (local.local_records) {
      bundle.records = Object.assign({}, bundle.records || {});
      Object.keys(local.local_records).forEach((pid) => {
        bundle.records[pid] = Object.assign({}, bundle.records[pid] || {});
        Object.keys(local.local_records[pid]).forEach((iid) => {
          const loc = local.local_records[pid][iid];
          const cur = bundle.records[pid][iid];
          if (!cur || String(loc.client_ts || '') >= String(cur.client_ts || '')) {
            bundle.records[pid][iid] = loc;
          }
        });
      });
    }
    if (Array.isArray(local.local_photos) && local.local_photos.length) {
      const map = new Map();
      (bundle.photos || []).forEach((p) => map.set(p.client_id, p));
      local.local_photos.forEach((p) => map.set(p.client_id, Object.assign({}, map.get(p.client_id) || {}, p)));
      bundle.photos = Array.from(map.values());
    }
    if (Array.isArray(local.local_voices) && local.local_voices.length) {
      const map = new Map();
      (bundle.voices || []).forEach((v) => map.set(v.client_id, v));
      local.local_voices.forEach((v) => map.set(v.client_id, v));
      bundle.voices = Array.from(map.values());
    }
    if (local.local_segments) {
      const map = new Map();
      (bundle.segments || []).forEach((s) => map.set(s.segment_id, s));
      Object.values(local.local_segments).forEach((s) => map.set(s.segment_id, s));
      bundle.segments = Array.from(map.values());
    }
    return bundle;
  }

  async function loadData(params) {
    const snap = params.get('snapshot');
    if (snap) {
      const res = await fetch(`./data/${encodeURIComponent(snap)}.json`);
      if (!res.ok) throw new Error(`스냅샷(${snap})을 찾을 수 없습니다.`);
      const data = await res.json();
      const seed = await loadSeedData();
      return { bundle: Object.assign({}, seed, data), sourceLabel: `스냅샷 ${snap}` };
    }

    const seed = await loadSeedData();
    const local = await readLocalSurveyIndexedDB();
    const webappUrl = (params.get('webapp') || (local && local.meta && local.meta.webapp_url_override) || CONFIG.WEBAPP_URL || '').trim();

    if (webappUrl) {
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
      try {
        const sep = webappUrl.includes('?') ? '&' : '?';
        const res = await fetch(`${webappUrl}${sep}action=bundle`, {
          redirect: 'follow',
          signal: ctrl ? ctrl.signal : undefined
        });
        if (res.ok) {
          const remote = await res.json();
          if (remote && Array.isArray(remote.places)) {
            const merged = mergeLocalIntoBundle(Object.assign({}, seed, remote), local);
            try { localStorage.setItem(BUNDLE_CACHE_KEY, JSON.stringify(merged)); } catch (_e) {}
            return { bundle: merged, sourceLabel: '실시간 시트 연동' };
          }
        }
      } catch (_err) {
        // Fallback to cache or seed on timeout/network failure
      } finally {
        if (timer) clearTimeout(timer);
      }
      try {
        const cached = JSON.parse(localStorage.getItem(BUNDLE_CACHE_KEY) || 'null');
        if (cached && Array.isArray(cached.places)) {
          return { bundle: mergeLocalIntoBundle(cached, local), sourceLabel: '오프라인 캐시' };
        }
      } catch (_e) {}
    }

    const hasLocal = local && (
      (local.local_records && Object.keys(local.local_records).length > 0) ||
      (Array.isArray(local.local_photos) && local.local_photos.length > 0) ||
      (Array.isArray(local.local_voices) && local.local_voices.length > 0)
    );
    return {
      bundle: mergeLocalIntoBundle(seed, local),
      sourceLabel: hasLocal ? '사전조사 + 이 기기 입력값' : '사전조사 시드 데이터'
    };
  }

  /* -------------------- Field Resolution (v2 rules preserved) -------------------- */
  function getVal(bundle, pid, iid) {
    const rec = bundle.records && bundle.records[pid] && bundle.records[pid][iid];
    if (!rec || rec.value === '' || rec.value === null || rec.value === undefined) return '';
    return rec.value;
  }

  function resolveIconStatus(bundle, pid, key) {
    const explicit = String(getVal(bundle, pid, `icon_${key}`) || '').trim();
    if (['yes', 'partial', 'no', 'unknown'].includes(explicit)) return explicit;

    if (key === 'step_free') {
      const step = getVal(bundle, pid, 'entry_step_cm');
      if (step !== '') {
        const n = Number(step);
        if (Number.isFinite(n)) return n <= 2 ? 'yes' : (n <= 5 ? 'partial' : 'no');
      }
      const ramp = getVal(bundle, pid, 'entry_ramp');
      if (ramp === '없음(단차없음)' || ramp === '있음') return 'yes';
      if (ramp === '있음-가파름') return 'partial';
      if (ramp === '없음(계단만)') return 'no';
    } else if (key === 'elevator') {
      const ev = getVal(bundle, pid, 'elevator');
      if (ev === '있음') return 'yes';
      if (ev === '있음-직원호출') return 'partial';
      if (ev === '없음') return 'no';
    } else if (key === 'toilet') {
      const wc = getVal(bundle, pid, 'toilet_accessible');
      if (String(wc).includes('있음')) return 'yes';
      if (String(wc).includes('일부') || String(wc).includes('인근')) return 'partial';
      if (wc === '없음') return 'no';
    } else if (key === 'tactile') {
      const tac = getVal(bundle, pid, 'tactile_paving');
      if (String(tac).includes('연속') || tac === '있음') return 'yes';
      if (String(tac).includes('일부')) return 'partial';
      if (tac === '없음') return 'no';
    } else if (key === 'rental') {
      const r = getVal(bundle, pid, 'wheelchair_rental');
      if (String(r).includes('무료') || String(r).includes('가능') || r === '있음') return 'yes';
      if (r === '없음') return 'no';
    } else if (key === 'discount') {
      const fee = String(getVal(bundle, pid, 'fee_disabled') || '');
      if (fee.includes('불가') || fee.includes('없음')) return 'no';
      if (fee.includes('한정') || fee.includes('일부')) return 'partial';
      if (fee) return 'yes';
    }

    const pre = bundle.pre_research && bundle.pre_research[pid];
    if (pre && pre.icons && pre.icons[key]) return pre.icons[key];
    return 'unknown';
  }

  function renderCardIcons(bundle, pid, s = 3.2) {
    return IKEY.map(([k, g, label]) => {
      const st = resolveIconStatus(bundle, pid, k);
      if (st === 'unknown' || st === 'no') {
        return `<span title="${label}: 없음/미확인" style="opacity:.28;filter:grayscale(1);display:inline-block;line-height:0">${ic(g, s)}</span>`;
      }
      const mk = st === 'partial'
        ? `<b style="position:absolute;right:-.7mm;top:-1mm;font-size:4.6pt;color:${OR};background:#fff;border-radius:50%;line-height:1">△</b>`
        : '';
      return `<span title="${label}: ${st === 'partial' ? '일부' : '있음'}" style="position:relative;display:inline-block;line-height:0">${ic(g, s)}${mk}</span>`;
    }).join('');
  }

  function getLatestPhotosByRole(bundle, role, limit = 1) {
    const list = (bundle.photos || [])
      .filter((ph) => ph.role === role)
      .sort((a, b) => String(b.client_ts || '').localeCompare(String(a.client_ts || '')));
    return list.slice(0, limit).map((ph) => ph.dataUrl || ph.url || '').filter(Boolean);
  }

  function getCoverPhotoUrl(bundle, pid) {
    const list = (bundle.photos || [])
      .filter((ph) => ph.place_id === pid && ph.role === 'cover')
      .sort((a, b) => String(b.client_ts || '').localeCompare(String(a.client_ts || '')));
    return list.length ? (list[0].dataUrl || list[0].url || '') : '';
  }

  function getPlaceVoice(bundle, pid) {
    const list = (bundle.voices || [])
      .filter((v) => v.place_id === pid && v.text)
      .sort((a, b) => {
        const pa = a.pick ? 1 : 0;
        const pb = b.pick ? 1 : 0;
        if (pa !== pb) return pb - pa;
        return String(b.client_ts || '').localeCompare(String(a.client_ts || ''));
      });
    return list.length ? list[0].text : '';
  }

  function getStayLabel(p) {
    if (p.stay_min !== undefined && p.stay_min !== null && p.stay_min !== '') {
      const m = Number(p.stay_min);
      if (Number.isFinite(m) && m > 0) return `체류 ${m}분`;
    }
    const def = DEFAULT_STAY[p.place_id];
    if (def) return def.endsWith('분') ? `체류 ${def}` : def;
    if (p.type === 'STAY' || p.type === 'SHIP') return '1박';
    return '';
  }

  function getCardCopy(bundle, p) {
    const pre = (bundle.pre_research && bundle.pre_research[p.place_id]) || {};
    const facts = Array.isArray(pre.facts) ? pre.facts : [];

    const normalizeFerry = (s) => String(s || '').replace(/관부페리/g, '부관훼리');
    const tipsRaw = String(getVal(bundle, p.place_id, 'tips') || '').trim();
    const usedFactIdx = tipsRaw ? -1 : 0;
    const tips = tipsRaw
      ? tipsRaw.split(/\r?\n/).filter(Boolean).join(' · ')
      : (facts[0] && facts[0].text ? normalizeFerry(facts[0].text) : '현장 기록 예정');

    const cautionsRaw = String(getVal(bundle, p.place_id, 'cautions') || '').trim();
    const oneLineRaw = String(getVal(bundle, p.place_id, 'one_line') || '').trim();
    const unusedFact = facts.find((f, idx) => idx !== usedFactIdx && f && f.text);
    const info = cautionsRaw
      ? cautionsRaw.split(/\r?\n/).filter(Boolean).join(' · ')
      : (oneLineRaw || (unusedFact ? normalizeFerry(unusedFact.text) : '현장 기록 예정'));

    const voice = getPlaceVoice(bundle, p.place_id);
    return { tips, info, voice };
  }

  function renderMeasStrip(bundle, pid) {
    const step = getVal(bundle, pid, 'entry_step_cm');
    const slope = getVal(bundle, pid, 'max_slope_deg');
    const door = getVal(bundle, pid, 'entry_door_width_cm');
    const stepStr = step !== '' ? `${esc(step)}cm` : '—';
    let slopeStr = '—';
    if (slope !== '' && Number.isFinite(Number(slope))) {
      slopeStr = `${esc(slope)}°(${Math.round(slopePct(Number(slope)))}%)`;
    }
    const doorStr = door !== '' ? `${esc(door)}cm` : '—';
    return `<span><b>단차</b> ${stepStr}</span><span><b>경사</b> ${slopeStr}</span><span><b>문폭</b> ${doorStr}</span>`;
  }

  /* -------------------- Inside Sheet: DAY 1 · 2 · 3 -------------------- */
  function renderDayHead(dayNum, meta) {
    const routeHtml = (meta.route || []).map((x) => {
      if (x.startsWith('(') && x.endsWith(')')) {
        return `<span style="color:${OR};font-weight:800">${esc(x.slice(1, -1))}</span>`;
      }
      return `<b>${esc(x)}</b>`;
    }).join(' <span style="color:#b9c0cc">›</span> ');

    const statsHtml = (meta.stats || []).map(([big, small]) => `
      <div style="border-left:.8mm solid ${OR};padding:.2mm 0 .2mm 2mm">
        <div style="font-size:9.6pt;font-weight:900;color:${NAVY};line-height:1.1">${esc(big)}</div>
        <div style="font-size:5.8pt;color:${SUB}">${esc(small)}</div>
      </div>
    `).join('');

    const infoHtml = (meta.info || []).map(([k, v]) => `
      <b style="color:${k === '주의' ? OR : NAVY}">${esc(k)}</b><span>${esc(v)}</span>
    `).join('');

    return `
      <div style="display:flex;align-items:flex-end;gap:3mm">
        <div style="font-family:Georgia,serif;font-size:40pt;font-weight:900;line-height:.78;color:${NAVY}">${dayNum}</div>
        <div style="flex:1">
          <div style="font-size:7pt;font-weight:900;letter-spacing:.14em;color:${OR}">DAY ${dayNum} · ${esc(meta.date)}</div>
          <div style="font-size:16pt;font-weight:900;line-height:1.1;color:${INK}">${esc(meta.title)}</div>
        </div>
      </div>
      <div style="margin-top:2mm;font-size:6.8pt;line-height:1.5;color:${INK}">${routeHtml}</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:2mm;margin-top:2mm">${statsHtml}</div>
      <div style="margin-top:2.2mm;background:${YEL};border-radius:1.4mm;padding:1.6mm 2.4mm;font-size:6.6pt;line-height:1.55;color:${INK};display:grid;grid-template-columns:auto 1fr;gap:0 2mm">${infoHtml}</div>
    `;
  }

  function renderStopCard(bundle, p, num, pw, ph) {
    const startTime = (p.time || '').split('~')[0].trim();
    if (p.type === 'FOOD' || p.type === 'TRANSIT' || p.isMini) {
      const desc = p.memo || p.name_ja || '';
      return `
        <div style="position:relative;margin:1.1mm 0;display:flex;align-items:center;gap:1.6mm;font-size:6.6pt" id="${esc(p.place_id || '')}">
          <span style="position:absolute;left:-9.4mm;width:4.4mm;height:4.4mm;border-radius:50%;background:#fff;border:.6mm solid ${OR}"></span>
          <b style="color:${NAVY}">${esc(startTime)}</b>
          <span class="clamp-1" style="background:#eef1f5;border-radius:2mm;padding:.4mm 2mm"><b>${esc(p.name)}</b>${desc ? ` · ${esc(desc)}` : ''}</span>
        </div>
      `;
    }

    const { tips, info, voice } = getCardCopy(bundle, p);
    const stay = getStayLabel(p);
    const photoUrl = getCoverPhotoUrl(bundle, p.place_id);
    const tone = DEFAULT_TONE[p.place_id] || '#8ea6bd';
    const voiceHtml = voice
      ? `“${esc(voice)}” <span style="font-size:5.2pt;color:${SUB}">— 함께 간 참가자</span>`
      : `<span style="color:${SUB}">현장 인터뷰 기록 예정 — 함께 간 참가자</span>`;

    return `
      <div style="position:relative;margin:.8mm 0" id="${esc(p.place_id)}">
        <span style="position:absolute;left:-11mm;top:.6mm;width:7.4mm;height:7.4mm;border-radius:50%;background:${NAVY};color:#fff;font-weight:900;font-size:9pt;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 .7mm #fff">${num}</span>
        <span style="position:absolute;left:-12mm;top:8.6mm;width:9.4mm;text-align:center;font-size:6pt;font-weight:800;color:${NAVY};background:#fff">${esc(startTime)}</span>
        <div style="border:.4mm solid ${NAVY};border-radius:1.4mm;overflow:hidden;background:#fff">
          <div style="background:${NAVY};color:#fff;padding:.55mm 2mm;display:flex;align-items:baseline;gap:1.4mm">
            <b style="font-size:8.4pt;white-space:nowrap">${esc(p.name.replace(' (출국편, 선실·선내)', ' · 선내 1박').replace(' (귀국편)', ' 귀국 · 선내 1박').replace(' (입국)', '').replace(' (출국)', ' 출국'))}</b>
            ${p.name_ja ? `<span class="ja" style="font-size:5.4pt;opacity:.75;white-space:nowrap">${esc(p.name_ja)}</span>` : ''}
            ${stay ? `<span style="margin-left:auto;background:${OR};font-size:5.8pt;font-weight:900;border-radius:2mm;padding:0 1.6mm;white-space:nowrap">${esc(stay)}</span>` : ''}
          </div>
          <div style="display:grid;grid-template-columns:${pw}mm 1fr;gap:1.8mm;padding:.8mm 1.5mm">
            <div style="width:${pw}mm;height:${ph}mm;flex:none;background:#fff;padding:.5mm;overflow:hidden">
              ${photoBox(photoUrl, p.name.replace(/ \(.*\)/, ''), tone)}
            </div>
            <div style="font-size:6.2pt;line-height:1.28;color:${INK};display:flex;flex-direction:column;gap:.35mm;justify-content:center;min-width:0">
              <div style="display:flex;gap:1.2mm;align-items:flex-start">${CHK_ICON}<span class="clamp-1"><b style="color:${NAVY}">이렇게 하면 편해요</b> · ${esc(tips)}</span></div>
              <div style="display:flex;gap:1.2mm;align-items:flex-start">${WARN_ICON}<span class="clamp-1"><b style="color:#b56400">알아두면 좋아요</b> · ${esc(info)}</span></div>
              <div style="position:relative;background:#eef3fa;border-radius:1.6mm;padding:.45mm 2mm;margin-left:1.2mm">
                <span style="position:absolute;left:-1.3mm;top:1.1mm;border:1.3mm solid transparent;border-right-color:#eef3fa;border-left:0"></span>
                <span class="clamp-1">${voiceHtml}</span>
              </div>
              <div style="margin-top:.15mm;background:${YEL};border-radius:.8mm;padding:.25mm 1.2mm;display:flex;align-items:center;gap:1.4mm;font-size:5.8pt">
                <span style="display:inline-flex;gap:.4mm">${renderCardIcons(bundle, p.place_id, 3.2)}</span>
                <span style="margin-left:auto;display:flex;gap:1.8mm;white-space:nowrap">${renderMeasStrip(bundle, p.place_id)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderTipBox(tb) {
    const st = tb.dashed ? `border:.4mm dashed ${NAVY}` : `background:${YEL}`;
    return `
      <div style="margin-top:2.2mm;${st};border-radius:1.4mm;padding:2mm 2.8mm;font-size:6.8pt;line-height:1.58;color:${INK}">
        <b style="color:${NAVY};font-size:8pt">${esc(tb.title)}</b><br>
        ${(tb.lines || []).map((l) => `· ${l}`).join('<br>')}
      </div>
    `;
  }

  function getDayStops(places, dayNum) {
    if (dayNum === 1) {
      const p02 = places.find((p) => p.place_id === 'P02');
      const p03 = places.find((p) => p.place_id === 'P03');
      const list = [];
      if (p02) list.push(p02);
      list.push({ isMini: true, time: '17:30', name: '발권 · 출국심사', memo: '카운터에서 휠체어 보조·승선 순서 요청' });
      if (p03) list.push(p03);
      return list;
    }
    return places.filter((p) => Number(p.day) === dayNum);
  }

  function renderDayPanel(bundle, dayMeta, dayNum, widthMM, pw, ph) {
    const meta = dayMeta[String(dayNum)];
    const places = (bundle.places || []).slice().sort((a, b) => (Number(a.day) - Number(b.day)) || (Number(a.seq) - Number(b.seq)));
    const stops = getDayStops(places, dayNum);
    const miniOverrides = meta.mini_overrides || {};
    let n = 0;
    const cardsHtml = stops.map((s) => {
      const ov = s.place_id && miniOverrides[s.place_id];
      const item = ov ? Object.assign({}, s, ov) : s;
      if (!(item.type === 'FOOD' || item.type === 'TRANSIT' || item.isMini)) n += 1;
      return renderStopCard(bundle, item, n, pw, ph);
    }).join('');

    const tipsHtml = (meta.tipboxes || []).map(renderTipBox).join('');

    return `
      <div class="pnl pnl-pad" style="width:${widthMM}mm">
        ${renderDayHead(dayNum, meta)}
        <div class="v10-mapbox" style="height:${meta.mapHeightMM}mm">
          <img src="./assets/maps/${esc(meta.mapFile)}" alt="${esc(meta.mapTitle)}" />
          <span class="v10-map-tag">${esc(meta.mapTitle)}</span>
        </div>
        <div style="position:relative;padding-left:12mm;margin-top:2mm">
          <span style="position:absolute;left:5.1mm;top:2mm;bottom:3mm;width:1.6mm;background:${OR};border-radius:1mm"></span>
          <span style="position:relative;left:-12mm;display:inline-block;background:${OR};color:#fff;font-weight:900;font-size:6.4pt;padding:.3mm 1.8mm;border-radius:2mm">START</span>
          ${cardsHtml}
          <span style="position:relative;left:-12mm;display:inline-block;background:${NAVY};color:#fff;font-weight:900;font-size:6.4pt;padding:.3mm 2mm;border-radius:2mm">${esc(meta.goal || 'GOAL')}</span>
        </div>
        ${tipsHtml}
      </div>
    `;
  }

  /* -------------------- Outside Sheet: Flap (138) | Back (141) | Cover (141) -------------------- */
  function renderFlap(bundle, contacts, w = 138) {
    const th = IKEY.map(([, g, label]) => `<th style="padding:.8mm 0;width:9.5mm;font-weight:400"><div>${ic(g, 4.6)}</div><div style="font-size:4.8pt;color:${SUB};line-height:1.1;margin-top:.4mm">${esc(label)}</div></th>`).join('');
    const rows = FLAP_PLACES.map(([d, pid, nm]) => {
      const cells = IKEY.map(([k]) => {
        const st = resolveIconStatus(bundle, pid, k);
        const [sym, col] = SYM[st] || SYM.unknown;
        return `<td style="text-align:center;font-weight:900;font-size:8.4pt;color:${col}">${sym}</td>`;
      }).join('');
      return `<tr style="border-bottom:.25mm solid #e2e5ea"><td style="padding:1.3mm 0;white-space:nowrap"><b style="display:inline-block;width:10mm;font-size:5.8pt;color:${OR}">DAY ${d}</b>${esc(nm)}</td>${cells}</tr>`;
    }).join('');

    const discData = [
      ['부관훼리', 'P03', '본인 + 동반 1명 운임 20% · 전화 예약만'],
      ['카이쿄칸', 'P05', '수첩 제시 1,000엔(일반 2,500엔) · 개호자 1명 무료'],
      ['유메타워', 'P09', '수첩 제시 반액 380엔 · 개호인 1명 무료'],
      ['고쿠라성', 'P12', '장애인 우대는 기타큐슈 시민 한정 · 일반 요금']
    ];
    const discRows = discData.map(([nm, pid, fallback]) => {
      const fee = String(getVal(bundle, pid, 'fee_disabled') || '').trim();
      const proof = String(getVal(bundle, pid, 'discount_proof') || '').trim();
      const txt = fee ? `${fee}${proof ? ` (${proof})` : ''}` : fallback;
      return `<tr style="border-bottom:.25mm dotted #d9c98a"><td style="padding:.9mm 0;font-weight:900;width:20mm;color:${NAVY}">${nm}</td><td>${esc(txt)}</td></tr>`;
    }).join('');

    const jaRows = FLAP_JA_PHRASES.map(([ko, ja]) => `
      <div style="display:grid;grid-template-columns:1fr 1.25fr;gap:2mm;align-items:center;padding:1.1mm 0;border-bottom:.25mm dashed #c9cfd9">
        <span style="font-size:6.6pt;color:${SUB}">${esc(ko)}</span>
        <span class="ja" style="font-size:9pt;font-weight:900;color:${INK}">${esc(ja)}</span>
      </div>
    `).join('');

    const em = (contacts && contacts.emergency) || {};
    const qrs = (contacts && contacts.qrs) || [];
    const qrHtml = qrs.map((q) => `
      <div style="text-align:center;font-size:5.2pt;line-height:1.35;color:${SUB}">
        ${qrSVG(q.url, 19)}
        <b style="display:block;margin-top:.8mm;font-size:6.2pt;color:${NAVY}">${esc(q.title)}</b>
        ${esc(q.sub).replace(/\n/g, '<br>')}
      </div>
    `).join('');

    const inner = `
      ${h2('장소별 무장애 정보 한눈에', '○ 있음 · △ 일부 · ✕ 없음 · ? 현장 확인')}
      <table style="width:100%;border-collapse:collapse;font-size:7pt">
        <tr style="border-bottom:.45mm solid ${NAVY}"><th></th>${th}</tr>
        ${rows}
      </table>

      <div style="margin-top:4mm;background:${YEL};border-radius:1.4mm;padding:2.4mm 3mm">
        <b style="font-size:9pt;color:${NAVY}">장애인 할인</b>
        <table style="width:100%;border-collapse:collapse;font-size:6.8pt;margin-top:1mm">${discRows}</table>
        <div style="font-size:5.8pt;margin-top:1mm;color:${SUB}">※ 일본 장애인 수첩 기준 — 한국 장애인등록증 인정 여부는 현장 확인 후 반영</div>
      </div>

      <div style="margin-top:4mm">
        ${h2('손가락으로 가리키세요', '일본어 도움 문장')}
        ${jaRows}
      </div>

      <div style="margin-top:4mm">
        ${h2('긴급 연락처 · 더 알아보기')}
        <div style="display:grid;grid-template-columns:1fr 21mm 21mm;gap:2.4mm;align-items:start">
          <div style="font-size:6.8pt;line-height:1.7">
            <b>일본 구급·소방</b> ${esc(em.fire_ambulance || '119')} · <b>경찰</b> ${esc(em.police || '110')}<br>
            <b>${esc(em.consulate_name || '주후쿠오카 총영사관')}</b><br>${esc(em.consulate_phone || '092-771-0461')}<br>
            <b>${esc(em.callcenter_name || '영사콜센터(24시간)')}</b><br>${esc(em.callcenter_phone || '+82-2-3210-0404')}<br>
            <b>${esc(em.leader_label || '협회 인솔자')}</b> ${esc(em.leader_phone || '○○○-○○○○-○○○○')}
          </div>
          ${qrHtml}
        </div>
      </div>

      <div style="margin-top:3mm;background:#f4f6f9;border-radius:1.4mm;padding:2mm 2.6mm">
        <b style="font-size:7pt;color:${NAVY}">안쪽 지도 읽는 법</b>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:1mm 3mm;margin-top:1.2mm;font-size:6.2pt;color:${INK}">
          <span style="display:flex;align-items:center;gap:1.4mm"><svg width="9mm" height="2mm" viewBox="0 0 9 2"><path d="M0,1H9" stroke="${OR}" stroke-width="1.4"/></svg>걸어서 가는 길</span>
          <span style="display:flex;align-items:center;gap:1.4mm"><svg width="9mm" height="2mm" viewBox="0 0 9 2"><path d="M0,1H9" stroke="${OR}" stroke-width="1.2" stroke-dasharray="2 1.2"/></svg>배를 타고 가는 길</span>
          <span style="display:flex;align-items:center;gap:1.4mm"><svg width="9mm" height="2mm" viewBox="0 0 9 2"><path d="M0,1H9" stroke="${NAVY}" stroke-width="1" stroke-dasharray="2 1.2"/></svg>JR 열차로 가는 길</span>
          <span style="display:flex;align-items:center;gap:1.4mm"><b style="display:inline-flex;width:4mm;height:4mm;border-radius:50%;background:${NAVY};color:#fff;font-size:5.6pt;align-items:center;justify-content:center">1</b>그날 들르는 순서 (카드 번호와 같아요)</span>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:1mm 2.6mm;margin-top:1.6mm;font-size:6pt;color:${INK}">
          ${IKEY.map(([, g, label]) => `<span style="display:inline-flex;align-items:center;gap:.8mm">${ic(g, 3.6)}${esc(label)}</span>`).join('')}
        </div>
      </div>
    `;

    const innerW = ((w - 14) / 1.17).toFixed(2);
    return `<div class="pnl pnl-pad" style="width:${w}mm"><div style="zoom:1.17;width:${innerW}mm">${inner}</div></div>`;
  }

  function renderBackBox(title, inner, bg = '#fdf8e1') {
    return `
      <div style="background:${bg};border-radius:2mm;padding:3mm 3.4mm 3.2mm;margin-bottom:3.2mm">
        <div style="display:inline-block;font-size:11pt;font-weight:900;color:${NAVY};border-bottom:.9mm solid ${NAVY};padding:0 1mm .6mm 0;margin-bottom:2mm">${esc(title)}</div>
        ${inner}
      </div>
    `;
  }

  function renderBackCover(bundle, w = 141) {
    const places = (bundle.places || []).slice().sort((a, b) => (Number(a.day) - Number(b.day)) || (Number(a.seq) - Number(b.seq)));
    const peopleUrls = getLatestPhotosByRole(bundle, 'people', 3);
    const peopleDefs = [
      ['승선하는 참가자', '#7f9fc0'],
      ['경사 재는 조사팀', '#9fb08a'],
      ['연락선 위에서', '#a9b9c9']
    ];

    const dot = (html) => `<div style="display:flex;gap:1.6mm;align-items:baseline"><span style="width:2.2mm;height:2.2mm;border-radius:50%;background:#1f63b0;flex:none;transform:translateY(-.2mm)"></span><span>${html}</span></div>`;
    const peopleHtml = `
      <div style="display:grid;grid-template-columns:1fr 17mm;gap:2mm;align-items:center">
        <div style="font-size:7.6pt;line-height:1.6;font-weight:700;color:${INK}">
          ${dot('<b style="color:#1f63b0">전남광주통합특별시 장애인재활협회</b><br><span style="font-weight:400;color:#4a5060">장애 당사자 참가자 · 인솔</span>')}
          ${dot('<b style="color:#1f63b0">전남대학교 ‘내일’ 팀</b><br><span style="font-weight:400;color:#4a5060">현장 조사 · 실측 · 지도 제작</span>')}
        </div>
        ${WCH_ICON}
      </div>
      <div style="display:flex;gap:3mm;margin-top:2.4mm">
        ${peopleDefs.map(([cap, tone], i) => `<div style="width:28mm;height:28mm;border-radius:50%;overflow:hidden;border:.8mm solid #fff;box-shadow:0 .4mm 1.2mm rgba(0,0,0,.2);flex:none">${photoBox(peopleUrls[i] || '', cap, tone, true)}</div>`).join('')}
      </div>
    `;

    const step = (n, t, d) => `<div style="display:grid;grid-template-columns:6mm 1fr;gap:1.6mm;padding:.8mm 0"><b style="width:5.4mm;height:5.4mm;border-radius:50%;background:${NAVY};color:#fff;font-size:7pt;display:flex;align-items:center;justify-content:center">${n}</b><div><b style="color:${NAVY}">${t}</b><br><span style="color:#4a5060">${d}</span></div></div>`;
    const designHtml = `
      <div style="font-size:7.2pt;line-height:1.5;color:${INK}">
        ${step(1, '미리 찾아봤어요', `출발 전에 ${places.length || 18}곳의 무장애 정보를 인터넷과 전화로 조사했어요.`)}
        ${step(2, '직접 재 봤어요', '현장에서 입구 턱 높이, 경사, 문 너비를 줄자와 경사계로 쟀어요.')}
        ${step(3, '함께 느낀 점을 적었어요', '장애 당사자 참가자가 편했던 점·불편했던 점을 그날그날 기록했어요.')}
        <div style="margin-top:1mm;font-size:6.6pt;color:${SUB}">특히 배·연락선·열차처럼 <b style="color:${INK}">타고 내리는 곳</b>을 꼼꼼히 확인했어요.</div>
      </div>
    `;

    // Build 3-column schedule dynamically from PLACES (using p.tag if present)
    const autoTag = (p) => {
      if (p.tag) return p.tag;
      if (p.place_id === 'P02') return 'START';
      if (p.place_id === 'P11') return '체크인';
      if (p.place_id === 'P18') return 'GOAL';
      return '';
    };
    const shortName = (p) => p.name
      .replace(' (출국편, 선실·선내)', ' 승선')
      .replace(' (귀국편)', ' 귀국')
      .replace(' (입국)', ' 도착')
      .replace(' (출국)', ' 출국')
      .replace('카이쿄칸 수족관', '카이쿄칸')
      .replace('점심 식당 (카이쿄칸·가라토 인근)', '점심 · 가라토')
      .replace('가라토항 → 모지코항 연락선', '연락선 → 모지코')
      .replace('카이쿄 유메타워', '유메타워')
      .replace('시모노세키 → 고쿠라 이동', 'JR → 고쿠라')
      .replace('JR 고쿠라역 → 시모노세키역', 'JR → 시모노세키')
      .replace('시모노세키항 국제여객터미널', '시모노세키항')
      .replace('리버워크 기타큐슈', '리버워크')
      .replace('부산국제여객터미널', '부산항');

    const day1Rows = places
      .filter((p) => Number(p.day) === 1 && p.place_id !== 'P01')
      .map((p) => [(p.time || '').split('~')[0], autoTag(p), shortName(p)]);
    if (day1Rows.length >= 2) {
      day1Rows.splice(1, 0, ['17:30', '', '발권 · 출국심사']);
      day1Rows.push(['', '', '선내 1박']);
    }
    const day2Rows = places
      .filter((p) => Number(p.day) === 2)
      .map((p) => [(p.time || '').split('~')[0], autoTag(p), shortName(p)]);
    const day3Rows = [
      ['', '체크아웃', ''],
      ...places
        .filter((p) => Number(p.day) === 3 && p.place_id !== 'P15')
        .map((p) => [(p.time || '').split('~')[0], autoTag(p), shortName(p)])
    ];
    const p18 = places.find((p) => p.place_id === 'P18');
    if (p18) {
      day3Rows.push([`12.23 ${(p18.time || '').split('~')[0]}`, autoTag(p18) || 'GOAL', '부산항']);
    }

    const cols = [
      ['1일차 (12월 20일)', day1Rows],
      ['2일차 (12월 21일)', day2Rows],
      ['3일차 (12월 22일)', day3Rows]
    ].map(([hdr, rows]) => `
      <div>
        <div style="text-align:center;font-size:7.4pt;font-weight:900;color:${INK};border-bottom:.4mm solid ${NAVY};padding-bottom:.6mm;margin-bottom:.8mm">${hdr}</div>
        ${rows.map(([t, tg, x]) => `<div style="font-size:6.8pt;line-height:1.38;padding:.75mm 0;border-bottom:.2mm solid #e3e6eb">${t ? `<b style="color:${NAVY}">${esc(t)}</b> ` : ''}${schedTag(tg)}${esc(x)}</div>`).join('')}
      </div>
    `).join('');

    const schedHtml = `
      <div style="text-align:center;background:#e9ecf1;border-radius:1mm;padding:.8mm;font-size:7pt;font-weight:900;color:${INK}">2026년 12월 20일 – 23일 · 부산 → 시모노세키 · 기타큐슈 → 부산</div>
      <div style="height:2mm"></div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:2.2mm">${cols}</div>
      <div class="v10-mapbox" style="margin-top:2.4mm;height:84mm;background:#fff">
        <img src="./assets/maps/back_tourmap.svg" alt="시모노세키·모지코·고쿠라 전체 투어 맵" />
        <span class="v10-map-tag">TOUR MAP</span>
      </div>
    `;

    return `<div class="pnl pnl-pad" style="width:${w}mm">${renderBackBox('함께 간 사람들', peopleHtml)}${renderBackBox('이 코스는 이렇게 만들었어요', designHtml)}${renderBackBox('2박 3일 일정표', schedHtml, '#f3f5f8')}</div>`;
  }

  function renderCover(bundle, w = 141) {
    const coverUrl = getLatestPhotosByRole(bundle, 'cover_main', 1)[0] || '';
    const reasons = [
      '부산에서 배로 하룻밤 — 공항 이동 없이 닿는 가장 가까운 해외',
      '간몬해협 양쪽을 연락선 5분이 이어 주는 짧고 평탄한 동선',
      '수족관 · 전망대 · 성 · 쇼핑몰 모두 엘리베이터와 다목적 화장실을 갖춤'
    ].map((t) => `<div style="display:flex;gap:1.6mm;padding:.5mm 0"><b style="color:${OR}">·</b><span>${t}</span></div>`).join('');

    const dayCards = [
      [1, '12.20', '부산항 · 부관훼리'],
      [2, '12.21', '시모노세키 · 모지코'],
      [3, '12.22', '고쿠라 · 귀국 배']
    ].map(([d, dt, t]) => `
      <div style="border-top:.9mm solid ${OR};background:#f3f5f8;padding:1.4mm 2mm">
        <div style="font-family:Georgia,serif;font-size:15pt;font-weight:900;color:${NAVY};line-height:1">${d}</div>
        <div style="font-size:5.8pt;color:${SUB}">DAY ${d} · ${dt}</div>
        <div style="font-size:7pt;font-weight:800;line-height:1.3;margin-top:.4mm;color:${INK}">${t}</div>
      </div>
    `).join('');

    return `
      <div class="pnl" style="width:${w}mm">
        <div style="position:absolute;left:0;top:0;width:${w}mm;height:196mm">
          ${photoBox(coverUrl, '표지 사진 — 연락선에서 본 간몬해협 (12/21 촬영)', '#6f9fc0')}
        </div>
        <div style="position:absolute;left:7mm;top:8mm;display:flex;align-items:center">
          <span style="font-family:Georgia,serif;font-size:22pt;font-weight:400;color:#fff;border:.4mm solid #fff;padding:0 2mm;line-height:1.1;background:rgba(28,53,97,.35)">01</span>
          <span style="background:#fff;color:${NAVY};font-weight:900;font-size:8.4pt;padding:1.6mm 6mm 1.6mm 3mm;clip-path:polygon(0 0,88% 0,100% 50%,88% 100%,0 100%)">부산 → 시모노세키 · 기타큐슈</span>
        </div>
        <div style="position:absolute;left:5mm;bottom:107mm;writing-mode:vertical-rl;font-family:Georgia,serif;font-size:50pt;font-weight:700;letter-spacing:.06em;color:transparent;-webkit-text-stroke:.5mm #fff;line-height:1">in KANMON</div>
        <div style="position:absolute;right:9mm;top:24mm;display:flex;gap:1.6mm;align-items:flex-start">
          <div style="writing-mode:vertical-rl;background:${NAVY};color:#fff;font-size:12pt;font-weight:900;padding:4mm 2mm 7mm;clip-path:polygon(0 0,100% 0,100% 100%,50% 96%,0 100%);letter-spacing:.08em">간몬해협 편</div>
          <div style="writing-mode:vertical-rl;color:#fff;font-size:15pt;font-weight:900;letter-spacing:.06em;text-shadow:0 .3mm 1.4mm rgba(0,0,0,.45)">유니버설 투어리즘 모델코스</div>
        </div>
        <div style="position:absolute;left:8mm;right:8mm;top:202mm">
          <div style="font-size:22pt;font-weight:900;line-height:1.12;color:${NAVY}">배로 건너는<br>간몬해협 무장애 코스</div>
          <div style="font-size:7.6pt;font-weight:800;color:${OR};margin-top:1.4mm;letter-spacing:.06em">2026.12.20 – 12.23 · 2박 3일 (선내 2박 포함)</div>
          <div style="margin-top:3mm">
            <span style="display:inline-block;font-size:10pt;font-weight:900;color:${NAVY};border-bottom:.9mm solid ${NAVY};padding-bottom:.4mm">간몬해협<span style="font-size:8pt;font-weight:700">을 고른 이유</span></span>
            <div style="font-size:7.2pt;line-height:1.55;color:${INK};margin-top:1.6mm">${reasons}</div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:2mm;margin-top:3.4mm">${dayCards}</div>
        </div>
        <div style="position:absolute;left:8mm;right:8mm;bottom:6mm;display:flex;justify-content:space-between;align-items:flex-end;font-size:6.6pt;line-height:1.55;color:${SUB};border-top:.3mm solid #d6dae2;padding-top:1.8mm">
          <div>주관 <b style="color:${INK}">전남광주통합특별시 장애인재활협회</b><br>현장조사 · 제작 <b style="color:${INK}">전남대학교 ‘내일’ 팀</b></div>
          <div>2026.12</div>
        </div>
      </div>
    `;
  }

  function wrapSheet(innerHtml, side, bleed) {
    const sheetEl = `<div class="sheet" data-side="${side}">${innerHtml}</div>`;
    if (!bleed) return `<div class="sheet-wrap">${sheetEl}</div>`;
    const marks = [
      'left:0;top:3mm;width:2.5mm;height:.2mm', 'left:3mm;top:0;width:.2mm;height:2.5mm',
      'right:0;top:3mm;width:2.5mm;height:.2mm', 'right:3mm;top:0;width:.2mm;height:2.5mm',
      'left:0;bottom:3mm;width:2.5mm;height:.2mm', 'left:3mm;bottom:0;width:.2mm;height:2.5mm',
      'right:0;bottom:3mm;width:2.5mm;height:.2mm', 'right:3mm;bottom:0;width:.2mm;height:2.5mm'
    ].map((s) => `<i class="crop-mark" style="${s}"></i>`).join('');
    return `<div class="sheet-wrap"><div class="sheet-outer">${marks}${sheetEl}</div></div>`;
  }

  function renderLeaflet(bundle, meta, bleed, sourceLabel) {
    const { dayMeta, contacts } = meta;
    const insideHtml =
      renderDayPanel(bundle, dayMeta, 1, 141, 36, 24) +
      renderDayPanel(bundle, dayMeta, 2, 141, 21, 13) +
      renderDayPanel(bundle, dayMeta, 3, 138, 24, 15) +
      fold(141) + fold(282);

    const outsideHtml =
      renderFlap(bundle, contacts, 138) +
      renderBackCover(bundle, 141) +
      renderCover(bundle, 141) +
      fold(138) + fold(279);

    document.getElementById('app').innerHTML = `
      <p class="cap"><span>안쪽면 (DAY 1 141 | DAY 2 141 | DAY 3 138mm) · ${esc(sourceLabel)}</span><span>420 × 297 mm</span></p>
      ${wrapSheet(insideHtml, 'inside', bleed)}
      <p class="cap"><span>바깥면 (안쪽 날개 138 | 뒷표지 141 | 표지 141mm) · ${esc(sourceLabel)}</span><span>420 × 297 mm</span></p>
      ${wrapSheet(outsideHtml, 'outside', bleed)}
    `;
  }

  /* -------------------- Accessible Large-Text / Audio View (?view=read) -------------------- */
  function speakText(text, lang = 'ko-KR') {
    if (!('speechSynthesis' in window)) {
      alert('이 브라우저는 음성 읽기를 지원하지 않습니다.');
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  }

  function renderReaderView(bundle, meta, sourceLabel) {
    document.body.classList.add('reader-mode');
    document.getElementById('toolbar').style.display = 'none';
    document.getElementById('printGuideBar').style.display = 'none';

    const places = (bundle.places || []).slice().sort((a, b) => (Number(a.day) - Number(b.day)) || (Number(a.seq) - Number(b.seq)));
    const statusText = { yes: '있음', partial: '일부 가능', no: '없음', unknown: '확인 예정' };
    const em = (meta.contacts && meta.contacts.emergency) || {};

    const placeSection = (day, title) => {
      const rawList = day === 4 ? places.filter((p) => Number(p.day) === 4) : getDayStops(places, day);
      const dayMetaObj = (meta.dayMeta && meta.dayMeta[String(day)]) || {};
      const miniOverrides = dayMetaObj.mini_overrides || {};
      const list = rawList.map((s) => {
        const ov = s.place_id && miniOverrides[s.place_id];
        return ov ? Object.assign({}, s, ov) : s;
      });
      if (!list.length) return '';
      const norm = (s) => String(s || '').replace(/관부페리/g, '부관훼리');
      return `
        <section class="reader-section">
          <h2 style="color:${NAVY}">${title}</h2>
          ${list.map((p) => {
            const pName = norm(p.name);
            if (p.isMini || p.type === 'FOOD' || p.type === 'TRANSIT') {
              const desc = norm(p.memo || p.name_ja || '');
              const speechMini = `${pName}. ${p.time || ''}. ${desc}`;
              return `
                <article class="reader-place" ${p.place_id ? `id="${esc(p.place_id)}"` : ''}>
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                    <div>
                      <div style="font-size:0.85em;font-weight:800;color:${OR}">${esc(p.time || '')}</div>
                      <h3 style="margin:2px 0;">${esc(pName)}</h3>
                      ${desc ? `<p style="margin:4px 0;color:#334155">${esc(desc)}</p>` : ''}
                    </div>
                    <button type="button" class="reader-btn" data-speak="${esc(speechMini)}" aria-label="${esc(pName)} 읽어주기">🔊 듣기</button>
                  </div>
                  ${p.place_id ? `<div style="margin-top:6px"><a href="../survey/#place=${esc(p.place_id)}" style="font-size:0.85em;font-weight:800;color:${NAVY}">이 장소 현장조사 열기 →</a></div>` : ''}
                </article>
              `;
            }
            const { tips, info, voice } = getCardCopy(bundle, p);
            const step = getVal(bundle, p.place_id, 'entry_step_cm');
            const slope = getVal(bundle, p.place_id, 'max_slope_deg');
            const door = getVal(bundle, p.place_id, 'entry_door_width_cm');
            const iconSummary = IKEY.map(([k, , lbl]) => `${lbl}: ${statusText[resolveIconStatus(bundle, p.place_id, k)]}`).join(', ');
            const speech = `${pName}. ${p.time || ''}. 이렇게 하면 편해요: ${tips}. 알아두면 좋아요: ${info}. ${iconSummary}.`;
            return `
              <article class="reader-place" id="${esc(p.place_id)}">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                  <div>
                    <div style="font-size:0.85em;font-weight:800;color:${OR}">${esc(p.time || '')}</div>
                    <h3 style="margin:2px 0;">${esc(pName)} ${p.name_ja ? `<span class="ja" style="font-size:0.8em;color:#64748b">(${esc(p.name_ja)})</span>` : ''}</h3>
                  </div>
                  <button type="button" class="reader-btn" data-speak="${esc(speech)}" aria-label="${esc(pName)} 읽어주기">🔊 듣기</button>
                </div>
                <p style="margin:6px 0"><strong>✔ 이렇게 하면 편해요:</strong> ${esc(tips)}</p>
                <p style="margin:6px 0"><strong>ⓘ 알아두면 좋아요:</strong> ${esc(info)}</p>
                ${voice ? `<p style="margin:6px 0;background:#eef3fa;padding:8px 12px;border-radius:8px">“${esc(voice)}” — 함께 간 참가자</p>` : ''}
                <p style="font-size:0.9em;color:#334155"><strong>시설:</strong> ${esc(iconSummary)}</p>
                <p style="font-size:0.9em;color:#334155">
                  <strong>실측:</strong>
                  단차 ${step !== '' ? `${esc(step)}cm` : '확인 예정'} ·
                  경사 ${slope !== '' && Number.isFinite(Number(slope)) ? `${esc(slope)}° (${slopePct(Number(slope)).toFixed(1)}%)` : '확인 예정'} ·
                  문폭 ${door !== '' ? `${esc(door)}cm` : '확인 예정'}
                </p>
                <div style="margin-top:8px">
                  <a href="../survey/#place=${esc(p.place_id)}" style="font-size:0.85em;font-weight:800;color:${NAVY}">이 장소 현장조사 열기 →</a>
                </div>
              </article>
            `;
          }).join('')}
        </section>
      `;
    };

    document.getElementById('app').innerHTML = `
      <main class="reader-wrap">
        <div class="reader-hero">
          <div style="font-size:0.85em;font-weight:700;color:#ffe14d">전남광주통합특별시 장애인재활협회 × 전남대학교 ‘내일’ 팀 · ${esc(sourceLabel)}</div>
          <h1>배로 건너는 간몬해협 무장애 코스</h1>
          <p style="margin-top:6px">부산 → 시모노세키 · 기타큐슈 · 2026.12.20 – 12.23 (큰 글씨·음성 안내판)</p>
        </div>
        <div class="reader-controls" role="region" aria-label="보기 및 음성 설정">
          <button type="button" class="reader-btn active" data-font="base">보통 글씨</button>
          <button type="button" class="reader-btn" data-font="lg">크게</button>
          <button type="button" class="reader-btn" data-font="xl">아주 크게</button>
          <button type="button" class="reader-btn primary" id="btnStopSpeak">⏹ 음성 중지</button>
          <a class="reader-btn" href="./" style="display:inline-flex;align-items:center;text-decoration:none">📄 리플릿 인쇄 보기</a>
          <a class="reader-btn" href="../" style="display:inline-flex;align-items:center;text-decoration:none">🗺️ 3D 맵</a>
        </div>
        ${placeSection(1, 'DAY 1 — 12월 20일(일) 바다를 건너는 첫날')}
        ${placeSection(2, 'DAY 2 — 12월 21일(월) 해협 양쪽을 걷는 날')}
        ${placeSection(3, 'DAY 3 — 12월 22일(화) 성과 강, 그리고 귀국 배')}
        ${placeSection(4, '12월 23일(수) 부산 도착')}
        <section class="reader-section">
          <h2>일본어 도움 문장</h2>
          ${FLAP_JA_PHRASES.map(([ko, ja]) => `
            <div class="reader-ja-card">
              <div><div style="font-size:0.88em;color:#475569">${esc(ko)}</div><div class="ja" style="font-size:1.15em;font-weight:900">${esc(ja)}</div></div>
              <button type="button" class="reader-btn" data-speak-ja="${esc(ja)}" aria-label="일본어 음성 듣기">🔊</button>
            </div>
          `).join('')}
        </section>
        <section class="reader-section">
          <h2>긴급 연락처</h2>
          <p><strong>일본 구급·소방:</strong> ${esc(em.fire_ambulance || '119')} · <strong>경찰:</strong> ${esc(em.police || '110')}<br><strong>${esc(em.consulate_name || '주후쿠오카 총영사관')}:</strong> ${esc(em.consulate_phone || '092-771-0461')}<br><strong>${esc(em.callcenter_name || '영사콜센터(24시간)')}:</strong> ${esc(em.callcenter_phone || '+82-2-3210-0404')}</p>
        </section>
      </main>
    `;

    document.querySelectorAll('[data-font]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-font]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        document.body.classList.remove('reader-lg', 'reader-xl');
        if (btn.dataset.font === 'lg') document.body.classList.add('reader-lg');
        if (btn.dataset.font === 'xl') document.body.classList.add('reader-xl');
      });
    });
    document.querySelectorAll('[data-speak]').forEach((btn) => {
      btn.addEventListener('click', () => speakText(btn.dataset.speak, 'ko-KR'));
    });
    document.querySelectorAll('[data-speak-ja]').forEach((btn) => {
      btn.addEventListener('click', () => speakText(btn.dataset.speakJa, 'ja-JP'));
    });
    document.getElementById('btnStopSpeak').addEventListener('click', () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    });
    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /* -------------------- Bootstrap -------------------- */
  async function init() {
    const params = new URLSearchParams(location.search);
    const isPrint = params.get('mode') === 'print';
    const isBleed = params.get('bleed') === '1';
    const isRead = params.get('view') === 'read';
    const showGuides = params.get('guides') === '1';

    if (isPrint) document.body.classList.add('print-mode');
    if (showGuides) document.body.classList.add('show-guides');
    if (isBleed && !isRead) {
      document.body.classList.add('bleed');
      const styleEl = document.createElement('style');
      styleEl.textContent = '@page { size: 426mm 303mm; margin: 0; }';
      document.head.appendChild(styleEl);
      const tb = document.getElementById('toggleBleedLink');
      if (tb) { tb.textContent = '기본 용지(420×297)'; tb.href = './'; }
    }

    document.getElementById('btnPrint').addEventListener('click', () => window.print());

    try {
      const [{ bundle, sourceLabel }, meta] = await Promise.all([loadData(params), loadGuidebookMeta()]);
      const badge = document.getElementById('dataSourceBadge');
      if (badge) badge.textContent = `· ${sourceLabel}`;

      if (isRead) {
        renderReaderView(bundle, meta, sourceLabel);
      } else {
        renderLeaflet(bundle, meta, isBleed, sourceLabel);
      }
    } catch (err) {
      document.getElementById('app').innerHTML = `<div style="max-width:600px;margin:40px auto;padding:20px;background:#fff;border-radius:12px;color:#c23a54;font-weight:700;">리플릿 로드 오류: ${esc(err.message || err)}</div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
