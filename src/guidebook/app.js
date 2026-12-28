/* eslint-disable no-console */
(() => {
  'use strict';

  const CONFIG = window.BF2026_CONFIG || {
    WEBAPP_URL: '',
    HOST_ORG_NAME: '전남광주통합특별시 장애인재활협회',
    TEAM_NAME: '전남대학교 ‘내일’ 팀'
  };
  const BUNDLE_CACHE_KEY = 'bf2026_guidebook_last_bundle';

  const NAVY = '#1c3561';
  const OR = '#f08a00';
  const YEL = '#fff3c4';
  const INK = '#1d2026';
  const SUB = '#4a5060';

  const IKEY = [
    ['step_free', 'step', '단차 없음'],
    ['elevator', 'ev', '엘리베이터'],
    ['toilet', 'wc', '장애인 화장실'],
    ['tactile', 'tactile', '점자블록'],
    ['rental', 'rent', '휠체어 대여'],
    ['discount', 'disc', '장애인 할인']
  ];

  // Category colors preserved for the 6 pictograms (uniform 5mm rounded square everywhere)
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

  // C2: Official Google Noto Color Emoji 👉 (U+1F449) SVG file — Apache 2.0, NO background box, NO emoji font dependency
  const NOTO_HAND_IMG = '<img src="./assets/icons/emoji_u1f449.svg" alt="" class="v13-hand-svg" />';

  const DEFAULT_TONE = {
    P02: '#9fc4dc', P03: '#7f9fc0', P04: '#9fc4dc', P05: '#7fb6d4',
    P08: '#c98f6f', P09: '#a9b9cf', P11: '#bfae92', P12: '#9fb08a',
    P13: '#b9a6c9', P16: '#9fc4dc', P18: '#7f9fc0'
  };

  const DEFAULT_STAY = {
    P02: '90분', P03: '1박', P04: '120분', P05: '120분',
    P08: '70분', P09: '60분', P11: '1박', P12: '120분',
    P13: '200분', P16: '30분', P18: '입국'
  };

  // C3: 9 Korean/Japanese phrases (existing 4 + 5 emergency/help phrases)
  const FLAP_JA_PHRASES = [
    ['경사판을 부탁드립니다', 'スロープをお願いします'],
    ['엘리베이터는 어디예요?', 'エレベーターはどこですか？'],
    ['장애인 화장실은 어디예요?', '多目的トイレはどこですか？'],
    ['휠체어를 빌릴 수 있나요?', '車いすを借りられますか？'],
    ['도움이 필요합니다.', '手伝いが必要です。'],
    ['잠시 기다려 주세요.', '少し待ってください。'],
    ['몸이 좋지 않습니다.', '体調が悪いです。'],
    ['구급차를 불러주세요.', '救急車を呼んでください。'],
    ['휠체어가 고장 났습니다.', '車いすが故障しました。']
  ];

  // Inline SVG icons (print-safe)
  const CHK_ICON = `<svg viewBox="0 0 12 12" style="width:2.9mm;height:2.9mm;flex:none;margin-top:.18mm"><circle cx="6" cy="6" r="6" fill="${NAVY}"/><path d="M3.2 6.2l1.9 1.9 3.8-4" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const WARN_ICON = `<svg viewBox="0 0 12 12" style="width:2.9mm;height:2.9mm;flex:none;margin-top:.18mm"><circle cx="6" cy="6" r="6" fill="${OR}"/><circle cx="6" cy="3.3" r=".9" fill="#fff"/><path d="M6 5.3v3.8" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></svg>`;
  const WCH_ICON = '<svg viewBox="0 0 24 24" style="width:11.5mm;height:11.5mm;flex:none"><circle cx="11" cy="3.6" r="2.2" fill="#1f63b0"/><path d="M10.5 7v6.5h6l2.6 6" fill="none" stroke="#1f63b0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.6 10.6a5.6 5.6 0 1 0 7 7" fill="none" stroke="#1f63b0" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const CAM_GLYPH = '<svg class="cam" viewBox="0 0 24 24"><path d="M4 8h3l2-2.6h6L17 8h3v11H4z" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.6" fill="none" stroke="#fff" stroke-width="1.5"/></svg>';
  const MODE_SVG = {
    ship: `<svg viewBox="0 0 24 24" style="width:2.8mm;height:2.8mm;flex:none" aria-hidden="true"><path d="M4 13l8-4 8 4-2 5H6l-2-5z" fill="${NAVY}"/><path d="M8 9V6h8v3M3 19.5c2 1.2 4 1.2 6 0s4-1.2 6 0 4 1.2 6 0" fill="none" stroke="${NAVY}" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    walk: `<svg viewBox="0 0 24 24" style="width:2.8mm;height:2.8mm;flex:none" aria-hidden="true"><circle cx="13" cy="4.2" r="2" fill="${NAVY}"/><path d="M12.5 7.5L9 12l3 2-1.5 6.5M12.5 7.5l3.5 3.5-2 2.5 3 7" fill="none" stroke="${NAVY}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    train: `<svg viewBox="0 0 24 24" style="width:2.8mm;height:2.8mm;flex:none" aria-hidden="true"><rect x="6" y="3" width="12" height="14" rx="2.5" fill="none" stroke="${NAVY}" stroke-width="2"/><path d="M6 10h12M9 14h.01M15 14h.01M8 17l-2 4M16 17l2 4" fill="none" stroke="${NAVY}" stroke-width="2" stroke-linecap="round"/></svg>`
  };
  const CHEV_INLINE = `<svg viewBox="0 0 10 10" style="width:2.1mm;height:2.1mm;flex:none" aria-hidden="true"><path d="M3 1.5L7 5L3 8.5" fill="none" stroke="${OR}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  /* -------------------- Utilities -------------------- */
  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeTerm(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/다목적\s*화장실/g, '장애인 화장실')
      .replace(/관부페리/g, '부관훼리')
      .replace(/간몬해협\s*무장애\s*코스/g, '기타큐슈 무장애코스')
      .replace(/2박\s*3일/g, '3박 4일')
      .replace(/아파호텔/g, '니시테츠 인 고쿠라')
      .replace(/…/g, '')
      .replace(/\.\.\./g, '')
      .trim();
  }

  function fitText(str, maxChars) {
    const cleanTail = (t) => t.replace(/[·—,;:\s]+$/g, '').trim();
    const clean = cleanTail(normalizeTerm(str).replace(/\s+/g, ' '));
    if (clean.length <= maxChars) return clean;
    const clauses = clean.split(/\s*[·—,;]\s*/).filter(Boolean);
    let out = '';
    for (const c of clauses) {
      const next = out ? `${out} · ${c}` : c;
      if (next.length <= maxChars) out = next;
      else break;
    }
    if (out && out.length >= 10) return cleanTail(out);
    const words = clean.split(' ');
    let wOut = '';
    for (const w of words) {
      const next = wOut ? `${wOut} ${w}` : w;
      if (next.length <= maxChars) wOut = next;
      else break;
    }
    return cleanTail(wOut || clean.slice(0, maxChars));
  }

  // Uniform 5mm rounded-square pictogram everywhere (cards + consolidated legend)
  function ic(k, s = 5) {
    const c = ICOL[k] || '#64748b';
    return `<svg viewBox="0 0 24 24" style="width:${s}mm;height:${s}mm;display:inline-block;vertical-align:middle;flex:none"><rect width="24" height="24" rx="3.6" fill="${c}"/>${GLY[k] || ''}</svg>`;
  }

  function slopePct(deg) {
    return Math.tan((deg * Math.PI) / 180) * 100;
  }

  function photoBox(url, caption, tone = '#9fc4dc') {
    const bg = `linear-gradient(160deg,${tone} 0%,${tone}cc 45%,#2d3b48 140%)`;
    const cap = normalizeTerm(caption);
    if (url) {
      return `<div class="v10-photo" style="background:${bg}"><img src="${esc(url)}" alt="${esc(cap)}" referrerpolicy="no-referrer" /></div>`;
    }
    return `<div class="v10-photo" style="background:${bg}">${CAM_GLYPH}<span style="padding:0 1.2mm">${esc(cap)}</span></div>`;
  }

  function fold(x) {
    return `<i class="fold" style="left:${x}mm"></i>`;
  }

  function h2(title, sub = '', iconHtml = '') {
    return `<div style="display:flex;align-items:flex-end;justify-content:space-between;border-bottom:.65mm solid ${NAVY};padding-bottom:.9mm;margin-bottom:1.4mm"><b style="font-size:10.4pt;color:${NAVY};display:inline-flex;align-items:center">${esc(title)}${iconHtml}</b><span style="font-size:5.4pt;color:${SUB}">${esc(sub)}</span></div>`;
  }

  /* -------------------- Compact Pure-JS QR Matrix Encoder -------------------- */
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
        for (let j = 1; j < gen.length; j++) res[i + j] ^= gfMul(gen[j], coef);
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
    const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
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
    while (dataBytes.length < spec.data) dataBytes.push(padBytes[dataBytes.length % 2]);

    const blockSize = Math.floor(spec.data / spec.blocks);
    const dataBlocks = [];
    const eccBlocks = [];
    for (let b = 0; b < spec.blocks; b++) {
      const slice = new Uint8Array(dataBytes.slice(b * blockSize, (b + 1) * blockSize));
      dataBlocks.push(slice);
      eccBlocks.push(rsRemainder(slice, spec.ecc));
    }
    const stream = [];
    for (let i = 0; i < blockSize; i++) for (let b = 0; b < spec.blocks; b++) stream.push(dataBlocks[b][i]);
    for (let i = 0; i < spec.ecc; i++) for (let b = 0; b < spec.blocks; b++) stream.push(eccBlocks[b][i]);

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
        for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) setMod(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1, true);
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
    stream.forEach((byte) => { for (let i = 7; i >= 0; i--) allBits.push((byte >>> i) & 1); });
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

  function qrSVG(url, sizeMM = 20) {
    const mat = encodeQR(url);
    const n = mat.length;
    const border = 1;
    const total = n + border * 2;
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (mat[r][c] === 1) d += `M${c + border},${r + border}h1v1h-1z`;
    return `<svg viewBox="0 0 ${total} ${total}" style="width:${sizeMM}mm;height:${sizeMM}mm;display:block;margin:0 auto" shape-rendering="crispEdges" role="img" aria-label="${esc(url)} QR 코드"><rect width="${total}" height="${total}" fill="#fff"/><path d="${d}" fill="${INK}"/></svg>`;
  }

  /* -------------------- Data Loading + v13 Safe Place Reconciliation -------------------- */
  function reconcileWithSeed(remote, seed) {
    const merged = Object.assign({}, seed, remote || {});
    const placeMap = new Map();
    (remote && Array.isArray(remote.places) ? remote.places : []).forEach((p) => {
      if (p && p.place_id) placeMap.set(p.place_id, Object.assign({}, p));
    });
    (seed.places || []).forEach((sp) => {
      if (placeMap.has(sp.place_id)) {
        const cur = placeMap.get(sp.place_id);
        placeMap.set(sp.place_id, Object.assign({}, cur, {
          day: sp.day,
          seq: sp.seq,
          time: sp.time,
          lat: sp.lat,
          lng: sp.lng,
          name: sp.name,
          name_ja: sp.name_ja || cur.name_ja || '',
          memo: sp.memo || cur.memo || '',
          hidden: Boolean(sp.hidden)
        }));
      } else {
        placeMap.set(sp.place_id, Object.assign({}, sp));
      }
    });
    merged.places = Array.from(placeMap.values())
      .filter((p) => !p.hidden)
      .sort((a, b) => (Number(a.day) - Number(b.day)) || (Number(a.seq) - Number(b.seq)));
    merged.pre_research = Object.assign({}, seed.pre_research || {}, (remote && remote.pre_research) || {});
    return merged;
  }

  async function readLocalSurveyIndexedDB() {
    if (!('indexedDB' in window)) return null;
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open('bf2026_survey_db');
        req.onerror = () => resolve(null);
        req.onupgradeneeded = (ev) => { ev.target.transaction.abort(); };
        req.onsuccess = () => {
          const idb = req.result;
          if (!idb.objectStoreNames.contains('cache')) { idb.close(); resolve(null); return; }
          const tx = idb.transaction('cache', 'readonly');
          const store = tx.objectStore('cache');
          const keys = ['meta', 'local_records', 'local_photos', 'local_voices', 'local_segments', 'bundle'];
          const out = {};
          keys.forEach((k) => { const r = store.get(k); r.onsuccess = () => { if (r.result) out[k] = r.result.value; }; });
          tx.oncomplete = () => { idb.close(); resolve(out); };
          tx.onerror = () => { idb.close(); resolve(null); };
        };
      } catch (_e) { resolve(null); }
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
    return { places, items, pre_research: preResearch, segments, ja_cards: jaCards, records: {}, photos: [], voices: [] };
  }

  async function loadGuidebookMeta() {
    const [dayMeta, contacts, photoSlots] = await Promise.all([
      fetch('./data/day_meta.json').then((r) => r.json()),
      fetch('./data/contacts.json').then((r) => r.json()),
      fetch('./data/photo_slots.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
    ]);
    return { dayMeta, contacts, photoSlots: photoSlots || {} };
  }

  function mergeLocalIntoBundle(bundle, local) {
    if (!local) return bundle;
    if (local.local_records) {
      bundle.records = Object.assign({}, bundle.records || {});
      Object.keys(local.local_records).forEach((pid) => {
        bundle.records[pid] = Object.assign({}, bundle.records[pid] || {});
        Object.keys(local.local_records[pid]).forEach((iid) => {
          const loc = local.local_records[pid][iid];
          const cur = bundle.records[pid][iid];
          if (!cur || String(loc.client_ts || '') >= String(cur.client_ts || '')) bundle.records[pid][iid] = loc;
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
    const seed = await loadSeedData();
    if (snap) {
      const res = await fetch(`./data/${encodeURIComponent(snap)}.json`);
      if (!res.ok) throw new Error(`스냅샷(${snap})을 찾을 수 없습니다.`);
      const data = await res.json();
      return { bundle: reconcileWithSeed(data, seed), sourceLabel: `스냅샷 ${snap}` };
    }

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
            const merged = mergeLocalIntoBundle(reconcileWithSeed(remote, seed), local);
            try { localStorage.setItem(BUNDLE_CACHE_KEY, JSON.stringify(merged)); } catch (_e) {}
            return { bundle: merged, sourceLabel: '실시간 시트 연동' };
          }
        }
      } catch (_err) {
        // Fallback to cache or seed
      } finally {
        if (timer) clearTimeout(timer);
      }
      try {
        const cached = JSON.parse(localStorage.getItem(BUNDLE_CACHE_KEY) || 'null');
        if (cached && Array.isArray(cached.places)) {
          return { bundle: mergeLocalIntoBundle(reconcileWithSeed(cached, seed), local), sourceLabel: '오프라인 캐시' };
        }
      } catch (_e) {}
    }

    const hasLocal = local && (
      (local.local_records && Object.keys(local.local_records).length > 0) ||
      (Array.isArray(local.local_photos) && local.local_photos.length > 0) ||
      (Array.isArray(local.local_voices) && local.local_voices.length > 0)
    );
    return {
      bundle: mergeLocalIntoBundle(reconcileWithSeed(null, seed), local),
      sourceLabel: hasLocal ? '사전조사 + 이 기기 입력값' : '사전조사 시드 데이터'
    };
  }

  /* -------------------- Field Resolution -------------------- */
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

  function renderCardIcons(bundle, pid) {
    return IKEY.map(([k, g, label]) => {
      const st = resolveIconStatus(bundle, pid, k);
      if (st === 'unknown' || st === 'no') {
        return `<span title="${label}: 없음/미확인" style="opacity:.26;filter:grayscale(1);display:inline-block;line-height:0">${ic(g, 5)}</span>`;
      }
      const mk = st === 'partial'
        ? `<b style="position:absolute;right:-.55mm;top:-.7mm;font-size:4.2pt;color:${OR};background:#fff;border-radius:50%;line-height:1;padding:0 .15mm">△</b>`
        : '';
      return `<span title="${label}: ${st === 'partial' ? '일부' : '있음'}" style="position:relative;display:inline-block;line-height:0">${ic(g, 5)}${mk}</span>`;
    }).join('');
  }

  function getLatestPhotosByRole(bundle, role, limit = 1) {
    const list = (bundle.photos || [])
      .filter((ph) => ph.role === role)
      .sort((a, b) => String(b.client_ts || '').localeCompare(String(a.client_ts || '')));
    return list.slice(0, limit).map((ph) => ph.dataUrl || ph.url || '').filter(Boolean);
  }

  function getCoverPhotoUrl(bundle, pid, photoSlots) {
    const slot = photoSlots && photoSlots.places && photoSlots.places[pid];
    if (slot && typeof slot.url === 'string' && slot.url.trim()) {
      return slot.url.trim();
    }
    const list = (bundle.photos || [])
      .filter((ph) => ph.place_id === pid && ph.role === 'cover')
      .sort((a, b) => String(b.client_ts || '').localeCompare(String(a.client_ts || '')));
    return list.length ? (list[0].dataUrl || list[0].url || '') : '';
  }

  function getCardCopy(bundle, p, maxChars = 44) {
    const pre = (bundle.pre_research && bundle.pre_research[p.place_id]) || {};
    const facts = Array.isArray(pre.facts) ? pre.facts : [];

    const tipsRaw = String(getVal(bundle, p.place_id, 'tips') || '').trim();
    const usedFactIdx = tipsRaw ? -1 : 0;
    const tipsFull = tipsRaw
      ? tipsRaw.split(/\r?\n/).filter(Boolean).join(' · ')
      : (facts[0] && facts[0].text ? facts[0].text : '현장 기록 예정');

    const cautionsRaw = String(getVal(bundle, p.place_id, 'cautions') || '').trim();
    const oneLineRaw = String(getVal(bundle, p.place_id, 'one_line') || '').trim();
    const unusedFact = facts.find((f, idx) => idx !== usedFactIdx && f && f.text);
    const infoFull = cautionsRaw
      ? cautionsRaw.split(/\r?\n/).filter(Boolean).join(' · ')
      : (oneLineRaw || (unusedFact ? unusedFact.text : '현장 기록 예정'));

    return {
      tips: fitText(tipsFull, maxChars),
      info: fitText(infoFull, maxChars)
    };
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

  function roleLabel(persona) {
    const p = String(persona || '').toLowerCase();
    if (p === 'wheelchair' || p.includes('휠체어')) return '휠체어 이용자';
    if (p === 'visual' || p.includes('시각')) return '시각장애 참가자';
    if (p === 'companion' || p.includes('동행')) return '동행자';
    return persona ? normalizeTerm(persona) : '함께 간 참가자';
  }

  function findPlace(places, pid) {
    return places.find((p) => p.place_id === pid) || { place_id: pid, name: pid, name_ja: '', type: 'CULTURE', time: '' };
  }

  /* -------------------- Inside Sheet: DAY 1 · DAY 2 · DAY 3–4 (v13) -------------------- */
  function renderDayHead(meta) {
    const bigFs = String(meta.bigNum || '').length > 1 ? '22pt' : '29pt';
    return `
      <div style="display:flex;align-items:flex-end;gap:2.2mm;padding-bottom:.9mm;border-bottom:.6mm solid ${NAVY}">
        <div style="font-family:Georgia,serif;font-size:${bigFs};font-weight:900;line-height:.82;color:${NAVY};white-space:nowrap">${esc(meta.bigNum)}</div>
        <div style="flex:1;min-width:0">
          <div style="font-size:6.5pt;font-weight:900;letter-spacing:.12em;color:${OR}">${esc(meta.badge)}</div>
          <div style="font-size:13pt;font-weight:900;line-height:1.1;color:${INK}">${esc(normalizeTerm(meta.title))}</div>
        </div>
      </div>
    `;
  }

  function routeLegendChip(item) {
    let svg = '';
    if (item.type === 'ferry') {
      svg = `<svg width="7.2mm" height="2mm" viewBox="0 0 14 4"><path d="M0,2H14" stroke="${OR}" stroke-width="1.3" stroke-dasharray="2.4 1.3"/></svg>`;
    } else if (item.type === 'ferry_ret') {
      svg = `<svg width="7.2mm" height="2mm" viewBox="0 0 14 4"><path d="M0,2H14" stroke="#d96b00" stroke-width="1.3" stroke-dasharray="2.0 1.2"/></svg>`;
    } else if (item.type === 'jr') {
      svg = `<svg width="7.2mm" height="2mm" viewBox="0 0 14 4"><path d="M0,2H14" stroke="${NAVY}" stroke-width="1.2" stroke-dasharray="2.2 1.2"/></svg>`;
    } else if (item.type === 'walk_out') {
      svg = `<svg width="7.2mm" height="2mm" viewBox="0 0 14 4"><path d="M0,2H14" stroke="#d96b00" stroke-width="1.4"/></svg>`;
    } else if (item.type === 'walk_ret') {
      svg = `<svg width="7.2mm" height="2mm" viewBox="0 0 14 4"><path d="M0,2H14" stroke="#f59e0b" stroke-width="1.3" stroke-dasharray="2.2 1.2"/></svg>`;
    } else {
      svg = `<svg width="7.2mm" height="2mm" viewBox="0 0 14 4"><path d="M0,2H14" stroke="${OR}" stroke-width="1.4"/></svg>`;
    }
    return `<span class="v12-map-legend-item">${svg}<span>${esc(item.label)}</span></span>`;
  }

  // B5: Unified identical mapbox (125×50mm) — ROUTE SYMBOLS ONLY (0 pictograms, 0 ○△×?)
  function renderUnifiedMap(meta) {
    const routeChips = (meta.routeLegend || []).map(routeLegendChip).join('');
    return `
      <div class="v12-mapbox">
        <div class="v12-map-canvas">
          <img src="./assets/maps/${esc(meta.mapFile)}" alt="${esc(normalizeTerm(meta.mapTitle))}" />
          <span class="v10-map-tag">${esc(normalizeTerm(meta.mapTitle))}</span>
        </div>
        <div class="v12-map-legend">${routeChips}</div>
      </div>
    `;
  }

  function renderMovePill(move) {
    if (!move) return '';
    const icon = MODE_SVG[move.mode] || MODE_SVG.walk;
    return `
      <div class="v12-move-row">
        <span class="v12-move-pill">${icon}<span>${esc(normalizeTerm(move.label))}</span>${CHEV_INLINE}</span>
      </div>
    `;
  }

  function renderPhotoCard(bundle, p, num, meta, photoH, maxChars, photoSlots) {
    const title = (meta.stopTitles && meta.stopTitles[p.place_id]) || normalizeTerm(p.name);
    const note = (meta.stopNotes && meta.stopNotes[p.place_id]) || '';
    const stay = DEFAULT_STAY[p.place_id] || '';
    const slot = photoSlots && photoSlots.places && photoSlots.places[p.place_id];
    const photoUrl = getCoverPhotoUrl(bundle, p.place_id, photoSlots);
    const photoAlt = (slot && slot.alt) || title;
    const tone = DEFAULT_TONE[p.place_id] || '#8ea6bd';
    const { tips, info } = getCardCopy(bundle, p, maxChars);

    return `
      <div class="v12-stop-card" data-pid="${esc(p.place_id)}" id="${esc(p.place_id)}">
        <span class="v12-num-circle">${num}</span>
        <div class="v12-card-frame">
          <div class="v12-card-head">
            <b style="font-size:8pt;white-space:nowrap">${esc(title)}</b>
            ${p.name_ja ? `<span class="ja" style="font-size:5pt;opacity:.78;white-space:nowrap">${esc(p.name_ja)}</span>` : ''}
            ${note ? `<span class="v12-card-note">${esc(note)}</span>` : ''}
            ${stay && !note ? `<span class="v12-card-stay" style="margin-left:auto">${esc(stay)}</span>` : (stay ? `<span class="v12-card-stay">${esc(stay)}</span>` : '')}
          </div>
          <div class="v12-card-body">
            <div style="width:62mm;height:${photoH}mm;background:#e2e8f0;border-radius:.8mm;overflow:hidden;flex:none">
              ${photoBox(photoUrl, photoAlt, tone)}
            </div>
            <div class="v12-card-right">
              <div style="font-size:5.75pt;color:${INK};display:flex;flex-direction:column;gap:1mm">
                <div class="v12-copy-line">${CHK_ICON}<span><b style="color:${NAVY}">이렇게 하면 편해요</b> · ${esc(tips)}</span></div>
                <div class="v12-copy-line">${WARN_ICON}<span><b style="color:#b56400">알아두면 좋아요</b> · ${esc(info)}</span></div>
              </div>
              <div style="display:flex;flex-direction:column;gap:.55mm">
                <div class="v12-card-icons-row">${renderCardIcons(bundle, p.place_id)}</div>
                <div class="v12-card-meas">${renderMeasStrip(bundle, p.place_id)}</div>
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
      <div style="margin-top:2.4mm;${st};border-radius:1.4mm;padding:2mm 2.6mm;font-size:6.5pt;line-height:1.5;color:${INK}">
        <b style="color:${NAVY};font-size:7.6pt">${esc(normalizeTerm(tb.title))}</b><br>
        ${(tb.lines || []).map((l) => `· ${normalizeTerm(l)}`).join('<br>')}
      </div>
    `;
  }

  // v14: Consolidated pictogram legend block — rendered ONLY at the bottom of inside DAY 1 panel
  function renderPictogramLegend() {
    const pictoCells = IKEY.map(([, g, label]) => `<div class="v13-picto-cell">${ic(g, 5)}<span>${esc(label)}</span></div>`).join('');
    return `
      <div id="pictogramLegendBlock" class="v13-picto-legend" style="margin-top:auto">
        <div style="display:flex;align-items:baseline;justify-content:space-between;border-bottom:.45mm solid ${NAVY};padding-bottom:.6mm">
          <b style="font-size:8.4pt;color:${NAVY}">무장애 픽토그램 안내</b>
          <span style="font-size:5.3pt;color:${SUB};font-weight:700">카드 아이콘과 동일 크기 (5mm)</span>
        </div>
        <div class="v13-picto-grid">${pictoCells}</div>
        <div style="margin-top:1.8mm;padding-top:1.3mm;border-top:.25mm dashed #cbd5e1;font-size:5.8pt;line-height:1.45;color:${INK}">
          <b>상태 기호:</b> <span style="color:#1e7a4c;font-weight:900">○</span> 있음 · <span style="color:${OR};font-weight:900">△</span> 일부 · <span style="color:#c23a54;font-weight:900">×</span> 없음 · <span style="color:#64748b;font-weight:900">?</span> 현장 확인<br>
          <b>회색 표시 규칙:</b> <span style="display:inline-flex;align-items:center;gap:.8mm;vertical-align:middle"><span style="opacity:.26;filter:grayscale(1);display:inline-flex;line-height:0">${ic('wc', 5)}</span> 흐린 회색 아이콘 = 없음 또는 미확인</span>
        </div>
      </div>
    `;
  }

  function renderDayPanel(bundle, dayMeta, dayKey, widthMM, photoH, maxChars, photoSlots) {
    const meta = dayMeta[dayKey];
    const places = bundle.places || [];
    const stops = (meta.stops || []).map((pid) => findPlace(places, pid));
    const moves = meta.moves || {};

    let html = '';
    if (meta.startMove) html += renderMovePill(meta.startMove);
    stops.forEach((p, idx) => {
      html += renderPhotoCard(bundle, p, idx + 1, meta, photoH, maxChars, photoSlots);
      if (moves[p.place_id]) html += renderMovePill(moves[p.place_id]);
    });

    const tipsHtml = (meta.tipboxes || []).map(renderTipBox).join('');
    const legendHtml = dayKey === '1' ? renderPictogramLegend() : '';
    const panelStyle = dayKey === '1'
      ? `width:${widthMM}mm;display:flex;flex-direction:column`
      : `width:${widthMM}mm`;

    return `
      <div class="pnl pnl-pad" style="${panelStyle}">
        ${renderDayHead(meta)}
        ${renderUnifiedMap(meta)}
        <div class="v12-timeline">
          <span class="v12-spine"></span>
          <span style="position:relative;left:-8.6mm;display:inline-block;background:${OR};color:#fff;font-weight:900;font-size:5.6pt;padding:.22mm 1.6mm;border-radius:2mm;margin-bottom:.5mm;z-index:3">${esc(meta.startLabel || 'START')}</span>
          ${html}
          <span style="position:relative;left:-8.6mm;display:inline-block;background:${NAVY};color:#fff;font-weight:900;font-size:5.6pt;padding:.22mm 1.8mm;border-radius:2mm;margin-top:.5mm;z-index:3">${esc(normalizeTerm(meta.goal || 'GOAL'))}</span>
        </div>
        ${tipsHtml}
        ${legendHtml}
      </div>
    `;
  }

  /* -------------------- Outside Sheet: Left Flap (138) | Back (141) | Cover (141) -------------------- */
  // C1 + C2 + C3 + C4: 2x2 photos + 9 phrases w/ official Noto 👉 SVG + contacts/QR + SINGLE pictogram legend at bottom
  function renderFlap(bundle, contacts, photoSlots, w = 138) {
    const peopleUrls = getLatestPhotosByRole(bundle, 'people', 4);
    const peopleDefs = [
      ['승선하는 참가자', '#7f9fc0'],
      ['경사 재는 조사팀', '#9fb08a'],
      ['연락선 위에서', '#a9b9c9'],
      ['고쿠라 거리 산책', '#b9a6c9']
    ];
    const peopleGrid = peopleDefs.map(([cap, tone], i) => {
      const slot = photoSlots && Array.isArray(photoSlots.people) ? photoSlots.people[i] : null;
      const url = (slot && typeof slot.url === 'string' && slot.url.trim()) ? slot.url.trim() : (peopleUrls[i] || '');
      const caption = (slot && slot.caption) || cap;
      return `
      <div style="height:33mm;border-radius:1.4mm;overflow:hidden;border:.35mm solid #cbd5e1">
        ${photoBox(url, caption, tone)}
      </div>
    `;
    }).join('');

    const dot = (html) => `<div style="display:flex;gap:1.4mm;align-items:baseline"><span style="width:2mm;height:2mm;border-radius:50%;background:#1f63b0;flex:none"></span><span>${html}</span></div>`;
    const peopleBox = `
      <div style="background:#fdf8e1;border-radius:2mm;padding:2.2mm 2.8mm 2.6mm;margin-bottom:3mm">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:2mm;margin-bottom:1.5mm">
          <div>
            <div style="display:inline-block;font-size:10.4pt;font-weight:900;color:${NAVY};border-bottom:.8mm solid ${NAVY};padding-bottom:.35mm;margin-bottom:1.2mm">함께 간 사람들</div>
            <div style="font-size:6.6pt;line-height:1.45;color:${INK}">
              ${dot(`<b style="color:#1f63b0">${esc(CONFIG.HOST_ORG_NAME || '전남광주통합특별시 장애인재활협회')}</b> · 당사자 참가·인솔`)}
              ${dot(`<b style="color:#1f63b0">${esc(CONFIG.TEAM_NAME || '전남대학교 ‘내일’ 팀')}</b> · 조사·실측·지도 제작`)}
            </div>
          </div>
          ${WCH_ICON}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:1.8mm">${peopleGrid}</div>
      </div>
    `;

    const jaRows = FLAP_JA_PHRASES.map(([ko, ja]) => `
      <div style="display:grid;grid-template-columns:1fr 1.25fr;gap:2mm;align-items:center;padding:2.65mm 0;border-bottom:.26mm dashed #c9cfd9">
        <span style="font-size:7.6pt;font-weight:700;color:${SUB}">${esc(ko)}</span>
        <span class="ja" style="font-size:10.1pt;font-weight:900;color:${INK};line-height:1.2">${esc(ja)}</span>
      </div>
    `).join('');

    const em = (contacts && contacts.emergency) || {};
    const qrs = (contacts && contacts.qrs) || [];
    const qrHtml = qrs.map((q) => `
      <div style="text-align:center;font-size:5.5pt;line-height:1.3;color:${SUB}">
        ${qrSVG(q.url, 23)}
        <b style="display:block;margin-top:.7mm;font-size:6.6pt;color:${NAVY}">${esc(q.title)}</b>
        ${esc(q.sub).replace(/\n/g, '<br>')}
      </div>
    `).join('');

    return `
      <div class="pnl pnl-pad" style="width:${w}mm;display:flex;flex-direction:column;justify-content:space-between">
        <div>
          ${peopleBox}
          <div style="margin-bottom:3.4mm">
            ${h2('손가락으로 가리키세요', '일본어 도움 문장 (9)', NOTO_HAND_IMG)}
            ${jaRows}
          </div>
          <div>
            ${h2('긴급 연락처 · 더 알아보기')}
            <div style="display:grid;grid-template-columns:1fr 25mm 25mm;gap:2.4mm;align-items:start;margin-top:1.2mm">
              <div style="font-size:7.2pt;line-height:1.72">
                <b>일본 구급·소방</b> ${esc(em.fire_ambulance || '119')} · <b>경찰</b> ${esc(em.police || '110')}<br>
                <b>${esc(em.consulate_name || '주후쿠오카 총영사관')}</b> ${esc(em.consulate_phone || '092-771-0461')}<br>
                <b>${esc(em.callcenter_name || '영사콜센터(24시간)')}</b><br>${esc(em.callcenter_phone || '+82-2-3210-0404')}<br>
                <b>${esc(em.leader_label || '협회 인솔자')}</b> ${esc(em.leader_phone || '○○○-○○○○-○○○○')}
              </div>
              ${qrHtml}
            </div>
          </div>
        </div>
        <div style="font-size:4.9pt;color:#64748b;text-align:right">가리키는 손 아이콘: Google Noto Color Emoji (Apache License 2.0)</div>
      </div>
    `;
  }

  function renderBackBox(title, inner, bg = '#fdf8e1', extraCls = '') {
    return `
      <div class="${extraCls}" style="background:${bg};border-radius:2mm;padding:2.6mm 3mm 2.8mm;margin-bottom:2.8mm">
        <div style="display:inline-block;font-size:10.4pt;font-weight:900;color:${NAVY};border-bottom:.8mm solid ${NAVY};padding:0 1mm .45mm 0;margin-bottom:1.6mm">${esc(title)}</div>
        ${inner}
      </div>
    `;
  }

  // v14: Always visible on screen AND ?mode=print with 4 speech-bubble slots
  function renderVoicesBlock(bundle) {
    const voices = (bundle.voices || [])
      .filter((v) => v && v.text && String(v.text).trim())
      .sort((a, b) => {
        const pa = a.pick ? 1 : 0;
        const pb = b.pick ? 1 : 0;
        if (pa !== pb) return pb - pa;
        return String(b.client_ts || '').localeCompare(String(a.client_ts || ''));
      })
      .slice(0, 4);

    const slots = [];
    for (let i = 0; i < 4; i++) {
      if (i < voices.length) {
        const v = voices[i];
        slots.push(`
          <div class="v14-voice-slot">
            <div style="font-size:6.8pt;line-height:1.42;color:${INK}">“${esc(normalizeTerm(v.text))}”</div>
            <div style="margin-top:.8mm;font-size:5.6pt;font-weight:800;color:${NAVY}">${esc(roleLabel(v.persona || v.role))}</div>
          </div>
        `);
      } else {
        slots.push(`<div class="v14-voice-slot v14-voice-slot-empty"><span>참가자 소감</span></div>`);
      }
    }

    const screenHint = voices.length === 0
      ? `<span class="voices-screen-only" style="font-size:6pt;font-weight:700;color:${SUB}">현장 소감 수집 중</span>`
      : '';

    return `
      <div id="voicesBlock" style="background:#eef3fa;border-radius:2mm;padding:2.6mm 3mm 3.4mm;margin-bottom:2.8mm">
        <div style="display:flex;align-items:baseline;justify-content:space-between;margin-bottom:1.8mm">
          <div style="display:inline-block;font-size:10.4pt;font-weight:900;color:${NAVY};border-bottom:.8mm solid ${NAVY};padding:0 1mm .45mm 0">함께 간 참가자 한마디</div>
          ${screenHint}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:3mm 2.2mm">${slots.join('')}</div>
      </div>
    `;
  }

  // ■ 0: Back cover schedule matches the latest association timetable verbatim (DAY + time ONLY, NO dates!)
  function renderBackCover(bundle, w = 141) {
    const day1Rows = [
      ['16:30~17:00', '여행사 미팅 · 탑승권 (부산항)'],
      ['17:00~18:00', '탑승 준비 · 출국심사'],
      ['18:00~18:30', '여객선 탑승 · 짐 정리'],
      ['18:30~19:30', '저녁식사'],
      ['19:30~21:00', '선실 · 선내 편의시설'],
      ['22:00~', '휴식 · 취침 (하룻밤)']
    ];
    const day2Rows = [
      ['06:00~07:10', '기상 · 아침식사'],
      ['07:10~08:30', '하선 준비 · 입국심사'],
      ['08:30~09:10', '시모노세키항 · 편의시설'],
      ['09:10~09:50', '카이쿄칸 이동'],
      ['09:50~11:50', '카이쿄칸 · 돌고래쇼'],
      ['11:50~13:00', '점심식사'],
      ['13:00~13:20', '모지코 이동 (연락선)'],
      ['13:20~14:30', '모지코 관광 · 사진'],
      ['14:30~15:00', '유메타워 이동 (복귀→도보)'],
      ['15:00~16:00', '카이쿄 유메타워 관람'],
      ['16:00~17:10', '고쿠라 이동 (JR)'],
      ['17:10~18:30', '숙소 체크인 · 휴식']
    ];
    const day3Rows = [
      ['07:00~09:00', '기상 · 아침식사'],
      ['09:00~09:30', '짐 정리 · 체크아웃'],
      ['09:30~10:00', '고쿠라성 이동'],
      ['10:00~12:00', '고쿠라성 관람'],
      ['12:00~12:10', '리버워크 이동'],
      ['12:10~13:10', '점심식사'],
      ['13:10~15:30', '리버워크 관람 · 자유'],
      ['15:30~16:00', '숙소 이동 · 짐 찾기'],
      ['16:00~16:40', '시모노세키역 이동'],
      ['16:40~17:30', '저녁식사'],
      ['17:30~18:00', '탑승권 발권 · 준비'],
      ['18:00~19:00', '여객선 탑승 (하룻밤)'],
      ['DAY 4', ''],
      ['06:00~07:10', '기상 · 아침식사'],
      ['07:10~07:30', '하선 준비'],
      ['07:40~08:30', '부산 도착 · 입국심사']
    ];

    const renderCol = (hdr, rows) => `
      <div>
        <div style="text-align:center;font-size:7pt;font-weight:900;color:${NAVY};border-bottom:.4mm solid ${NAVY};padding-bottom:.45mm;margin-bottom:.55mm">${hdr}</div>
        ${rows.map(([t, x]) => t === 'DAY 4'
          ? `<div style="text-align:center;font-size:6.2pt;font-weight:900;color:#fff;background:${OR};border-radius:.6mm;margin:.65mm 0 .4mm;padding:.2mm 0">DAY 4</div>`
          : `<div style="font-size:5.0pt;line-height:1.26;padding:.46mm 0;border-bottom:.18mm solid #e3e6eb"><b style="color:${NAVY};display:block;font-size:4.7pt">${esc(t)}</b>${esc(x)}</div>`
        ).join('')}
      </div>
    `;

    const schedHtml = `
      <div style="text-align:center;background:#e9ecf1;border-radius:1mm;padding:.6mm;font-size:6.4pt;font-weight:900;color:${INK}">3박 4일 · 부산 → 시모노세키 · 기타큐슈 → 부산</div>
      <div style="height:1.5mm"></div>
      <div style="display:grid;grid-template-columns:1fr 1.08fr 1.08fr;gap:1.8mm">
        ${renderCol('DAY 1', day1Rows)}
        ${renderCol('DAY 2', day2Rows)}
        ${renderCol('DAY 3–4', day3Rows)}
      </div>
      <div class="v10-mapbox" style="margin-top:2.2mm;height:78mm;background:#fff">
        <img src="./assets/maps/back_tourmap.svg" alt="시모노세키·모지코·고쿠라 전체 투어 맵" />
        <span class="v10-map-tag">TOUR MAP</span>
      </div>
    `;

    return `<div class="pnl pnl-pad" style="width:${w}mm">${renderVoicesBlock(bundle)}${renderBackBox('3박 4일 일정표', schedHtml, '#f3f5f8')}</div>`;
  }

  function renderCover(bundle, photoSlots, w = 141) {
    const coverSlot = photoSlots && photoSlots.cover_main;
    const coverUrl = (coverSlot && typeof coverSlot.url === 'string' && coverSlot.url.trim())
      ? coverSlot.url.trim()
      : (getLatestPhotosByRole(bundle, 'cover_main', 1)[0] || '');
    const coverCap = (coverSlot && coverSlot.caption) || '표지 사진 — 간몬해협을 건너는 연락선 위에서';
    const reasons = [
      '부산에서 배로 하룻밤 — 공항 이동 없이 닿는 가장 가까운 해외',
      '기타큐슈·시모노세키를 잇는 짧고 평탄한 해안·도심 동선',
      '수족관 · 전망대 · 성 · 쇼핑몰 모두 엘리베이터와 장애인 화장실 갖춤'
    ].map((t) => `<div style="display:flex;gap:1.6mm;padding:.5mm 0"><b style="color:${OR}">·</b><span>${t}</span></div>`).join('');

    const dayCards = [
      ['1', 'DAY 1', '부산항 · 부관훼리'],
      ['2', 'DAY 2', '카이쿄칸 · 모지코 · 유메타워'],
      ['3–4', 'DAY 3–4', '고쿠라성 · 리버워크 · 귀국 배']
    ].map(([big, lbl, t]) => `
      <div style="border-top:.9mm solid ${OR};background:#f3f5f8;padding:1.4mm 1.8mm">
        <div style="font-family:Georgia,serif;font-size:13.5pt;font-weight:900;color:${NAVY};line-height:1">${big}</div>
        <div style="font-size:5.6pt;font-weight:800;color:${OR};margin-top:.3mm">${lbl}</div>
        <div style="font-size:6.2pt;font-weight:800;line-height:1.25;margin-top:.35mm;color:${INK}">${t}</div>
      </div>
    `).join('');

    return `
      <div class="pnl" style="width:${w}mm">
        <div style="position:absolute;left:0;top:0;width:${w}mm;height:196mm">
          ${photoBox(coverUrl, coverCap, '#6f9fc0')}
        </div>
        <div style="position:absolute;left:7mm;top:8mm;display:flex;align-items:center">
          <span style="font-family:Georgia,serif;font-size:22pt;font-weight:400;color:#fff;border:.4mm solid #fff;padding:0 2mm;line-height:1.1;background:rgba(28,53,97,.35)">01</span>
          <span style="background:#fff;color:${NAVY};font-weight:900;font-size:8.4pt;padding:1.6mm 6mm 1.6mm 3mm;clip-path:polygon(0 0,88% 0,100% 50%,88% 100%,0 100%)">부산 → 시모노세키 · 기타큐슈</span>
        </div>
        <div style="position:absolute;left:5mm;bottom:107mm;writing-mode:vertical-rl;font-family:Georgia,serif;font-size:43pt;font-weight:700;letter-spacing:.04em;color:transparent;-webkit-text-stroke:.5mm #fff;line-height:1">in KITAKYUSHU</div>
        <div style="position:absolute;right:9mm;top:24mm;display:flex;gap:1.6mm;align-items:flex-start">
          <div style="writing-mode:vertical-rl;background:${NAVY};color:#fff;font-size:12pt;font-weight:900;padding:4mm 2mm 7mm;clip-path:polygon(0 0,100% 0,100% 100%,50% 96%,0 100%);letter-spacing:.08em">기타큐슈 편</div>
          <div style="writing-mode:vertical-rl;color:#fff;font-size:15pt;font-weight:900;letter-spacing:.06em;text-shadow:0 .3mm 1.4mm rgba(0,0,0,.45)">유니버설 투어리즘 모델코스</div>
        </div>
        <div style="position:absolute;left:8mm;right:8mm;top:202mm">
          <div style="font-size:22pt;font-weight:900;line-height:1.12;color:${NAVY}">배로 건너는<br>기타큐슈 무장애코스</div>
          <div style="font-size:7.6pt;font-weight:800;color:${OR};margin-top:1.4mm;letter-spacing:.06em">3박 4일 · 선내 2박 포함</div>
          <div style="margin-top:3mm">
            <span style="display:inline-block;font-size:10pt;font-weight:900;color:${NAVY};border-bottom:.9mm solid ${NAVY};padding-bottom:.4mm">기타큐슈<span style="font-size:8pt;font-weight:700">를 고른 이유</span></span>
            <div style="font-size:7.2pt;line-height:1.52;color:${INK};margin-top:1.5mm">${reasons}</div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:2mm;margin-top:3.2mm">${dayCards}</div>
        </div>
        <div style="position:absolute;left:8mm;right:8mm;bottom:6mm;display:flex;justify-content:space-between;align-items:flex-end;font-size:6.6pt;line-height:1.55;color:${SUB};border-top:.3mm solid #d6dae2;padding-top:1.8mm">
          <div>주관 <b style="color:${INK}">${esc(CONFIG.HOST_ORG_NAME || '전남광주통합특별시 장애인재활협회')}</b><br>현장조사 · 제작 <b style="color:${INK}">${esc(CONFIG.TEAM_NAME || '전남대학교 ‘내일’ 팀')}</b></div>
          <div>2026</div>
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
    const { dayMeta, contacts, photoSlots } = meta;
    // B6 Photo-first heights: DAY 1 = 62×54mm (2 cards), DAY 2 = 62×31mm (5 cards!), DAY 3–4 = 62×38mm (4 cards)
    const insideHtml =
      renderDayPanel(bundle, dayMeta, '1', 141, 54, 52, photoSlots) +
      renderDayPanel(bundle, dayMeta, '2', 141, 31, 46, photoSlots) +
      renderDayPanel(bundle, dayMeta, '3', 138, 38, 48, photoSlots) +
      fold(141) + fold(282);

    const outsideHtml =
      renderFlap(bundle, contacts, photoSlots, 138) +
      renderBackCover(bundle, 141) +
      renderCover(bundle, photoSlots, 141) +
      fold(138) + fold(279);

    document.getElementById('app').innerHTML = `
      <p class="cap"><span>안쪽면 (DAY 1 141 | DAY 2 141 | DAY 3–4 138mm) · ${esc(sourceLabel)}</span><span>420 × 297 mm</span></p>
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

    const places = bundle.places || [];
    const statusText = { yes: '있음', partial: '일부 가능', no: '없음', unknown: '확인 예정' };
    const em = (meta.contacts && meta.contacts.emergency) || {};
    const voices = (bundle.voices || []).filter((v) => v && v.text && String(v.text).trim()).slice(0, 4);

    const section = (dayKey) => {
      const dm = meta.dayMeta[dayKey];
      const list = (dm.stops || []).map((pid) => findPlace(places, pid));
      const moves = dm.moves || {};
      return `
        <section class="reader-section">
          <h2 style="color:${NAVY}">${esc(dm.badge)} — ${esc(normalizeTerm(dm.title))}</h2>
          ${dm.startMove ? `<p style="font-size:0.9em;color:${OR};font-weight:800;margin:8px 0 0">이동: ${esc(dm.startMove.label)}</p>` : ''}
          ${list.map((p, idx) => {
            const pName = (dm.stopTitles && dm.stopTitles[p.place_id]) || normalizeTerm(p.name);
            const note = (dm.stopNotes && dm.stopNotes[p.place_id]) || '';
            const { tips, info } = getCardCopy(bundle, p, 140);
            const step = getVal(bundle, p.place_id, 'entry_step_cm');
            const slope = getVal(bundle, p.place_id, 'max_slope_deg');
            const door = getVal(bundle, p.place_id, 'entry_door_width_cm');
            const iconSummary = IKEY.map(([k, , lbl]) => `${lbl}: ${statusText[resolveIconStatus(bundle, p.place_id, k)]}`).join(', ');
            const speech = `${idx + 1}번 ${pName}. ${note}. 이렇게 하면 편해요: ${tips}. 알아두면 좋아요: ${info}. ${iconSummary}.`;
            const mv = moves[p.place_id];
            const photoSlot = meta.photoSlots && meta.photoSlots.places && meta.photoSlots.places[p.place_id];
            const photoUrl = getCoverPhotoUrl(bundle, p.place_id, meta.photoSlots);
            const photoAlt = (photoSlot && photoSlot.alt) || pName;
            return `
              <article class="reader-place" id="${esc(p.place_id)}">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                  <div>
                    <h3 style="margin:2px 0;">${idx + 1}. ${esc(pName)} ${p.name_ja ? `<span class="ja" style="font-size:0.8em;color:#64748b">(${esc(p.name_ja)})</span>` : ''}</h3>
                    ${note ? `<div style="font-size:0.88em;font-weight:800;color:${OR}">${esc(note)}</div>` : ''}
                  </div>
                  <button type="button" class="reader-btn" data-speak="${esc(speech)}" aria-label="${esc(pName)} 읽어주기">🔊 듣기</button>
                </div>
                ${photoUrl ? `<img src="${esc(photoUrl)}" alt="${esc(photoAlt)}" referrerpolicy="no-referrer" style="width:100%;max-height:260px;object-fit:cover;border-radius:10px;margin:8px 0;display:block;" />` : ''}
                <p style="margin:6px 0"><strong>✔ 이렇게 하면 편해요:</strong> ${esc(tips)}</p>
                <p style="margin:6px 0"><strong>ⓘ 알아두면 좋아요:</strong> ${esc(info)}</p>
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
                ${mv ? `<p style="margin-top:8px;font-size:0.9em;font-weight:800;color:${NAVY}">다음 이동: ${esc(normalizeTerm(mv.label))}</p>` : ''}
              </article>
            `;
          }).join('')}
        </section>
      `;
    };

    const voicesHtml = voices.length
      ? `<section class="reader-section"><h2>함께 간 참가자 한마디</h2>${voices.map((v) => `<p style="margin:8px 0;background:#eef3fa;padding:10px 14px;border-radius:10px">“${esc(normalizeTerm(v.text))}” — <strong>${esc(roleLabel(v.persona || v.role))}</strong></p>`).join('')}</section>`
      : `<section class="reader-section voices-empty-box"><h2>함께 간 참가자 한마디</h2><p style="color:#475569">현장 소감 수집 중</p></section>`;

    document.getElementById('app').innerHTML = `
      <main class="reader-wrap">
        <div class="reader-hero">
          <div style="font-size:0.85em;font-weight:700;color:#ffe14d">${esc(CONFIG.HOST_ORG_NAME || '전남광주통합특별시 장애인재활협회')} × ${esc(CONFIG.TEAM_NAME || '전남대학교 ‘내일’ 팀')} · ${esc(sourceLabel)}</div>
          <h1>배로 건너는 기타큐슈 무장애코스</h1>
          <p style="margin-top:6px">부산 → 시모노세키 · 기타큐슈 · 3박 4일 (큰 글씨·음성 안내판)</p>
        </div>
        <div class="reader-controls" role="region" aria-label="보기 및 음성 설정">
          <button type="button" class="reader-btn active" data-font="base">보통 글씨</button>
          <button type="button" class="reader-btn" data-font="lg">크게</button>
          <button type="button" class="reader-btn" data-font="xl">아주 크게</button>
          <button type="button" class="reader-btn primary" id="btnStopSpeak">⏹ 음성 중지</button>
          <a class="reader-btn" href="./" style="display:inline-flex;align-items:center;text-decoration:none">📄 리플릿 인쇄 보기</a>
          <a class="reader-btn" href="../" style="display:inline-flex;align-items:center;text-decoration:none">🗺️ 3D 맵</a>
        </div>
        ${section('1')}
        ${section('2')}
        ${section('3')}
        ${voicesHtml}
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
    document.querySelectorAll('[data-speak]').forEach((btn) => btn.addEventListener('click', () => speakText(btn.dataset.speak, 'ko-KR')));
    document.querySelectorAll('[data-speak-ja]').forEach((btn) => btn.addEventListener('click', () => speakText(btn.dataset.speakJa, 'ja-JP')));
    document.getElementById('btnStopSpeak').addEventListener('click', () => { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); });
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

      if (isRead) renderReaderView(bundle, meta, sourceLabel);
      else renderLeaflet(bundle, meta, isBleed, sourceLabel);
    } catch (err) {
      document.getElementById('app').innerHTML = `<div style="max-width:600px;margin:40px auto;padding:20px;background:#fff;border-radius:12px;color:#c23a54;font-weight:700;">리플릿 로드 오류: ${esc(err.message || err)}</div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
