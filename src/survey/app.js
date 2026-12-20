/* eslint-disable no-console */
(() => {
  'use strict';

  const CONFIG = window.BF2026_CONFIG || {
    WEBAPP_URL: '',
    DEFAULT_AUTHORS: ['신중민', '강성빈', '권민호', '서지원'],
    APP_VERSION: '2026.12.19-v2'
  };

  const DB_NAME = 'bf2026_survey_db';
  const DB_VERSION = 1;
  const ALL_PLACE_TYPES = ['ASSEMBLY', 'TERMINAL', 'SHIP', 'TRANSIT', 'CULTURE', 'OUTDOOR', 'FOOD', 'STAY'];
  const TYPE_LABELS = {
    ASSEMBLY: '집결',
    TERMINAL: '터미널',
    SHIP: '선박',
    TRANSIT: '이동',
    CULTURE: '문화·관람',
    OUTDOOR: '야외',
    FOOD: '식당',
    STAY: '숙소'
  };
  const PHOTO_ROLES = [
    { id: 'cover', label: '대표' },
    { id: 'entrance', label: '입구/경사로' },
    { id: 'toilet', label: '화장실' },
    { id: 'ev', label: '엘리베이터' },
    { id: 'route', label: '동선' },
    { id: 'etc', label: '기타' }
  ];
  const REQUIRED_PHOTO_ROLES = ['cover', 'entrance', 'toilet', 'ev'];
  const DEDICATED_ITEM_IDS = new Set([
    'pre_verified',
    'pre_diff_note',
    'tips',
    'cautions',
    'voice_wheelchair',
    'voice_visual',
    'one_line'
  ]);
  const SECTION_ORDER = ['기본', '진입', '이동', '화장실', '시각', '인적지원', '이용정보', '선박', '터미널', '교통', '숙박', '식당', '리플릿 아이콘', '현장추가'];
  const ICON_VALUE_LABELS = {
    yes: '○ 있음',
    partial: '△ 일부',
    no: '✕ 없음',
    unknown: '? 미확인'
  };
  const MAX_PHOTO_BASE64_CHARS = 530000; // ~395KB binary

  let db = null;
  let syncInFlight = false;
  let syncTimer = null;
  let toastTimer = null;
  let authErrorMsg = '';
  let lastSyncError = '';

  const debounceTimers = new Map();
  const pendingFlushes = new Map();

  const state = {
    meta: {
      device_id: '',
      team_code: '',
      author: '',
      webapp_url_override: '',
      last_sync_ts: ''
    },
    seed: {
      places: [],
      items: [],
      pre_research: {},
      segments: [],
      ja_cards: []
    },
    bundle: null,
    local_records: {},     // { [place_id]: { [item_id]: { value, note, author, client_ts, pending } } }
    seen_values: {},       // { [place_id]: { [item_id]: [ { author, value, client_ts } ] } }
    local_photos: [],      // [ { client_id, place_id, role, caption, dataUrl, url, sizeKB, author, client_ts, synced } ]
    local_voices: [],      // [ { client_id, place_id, day, persona, text, author, client_ts } ]
    local_segments: {},    // { [segment_id]: { segment_id, group_id, place_id, group_title, step, label, status, note, author, client_ts } }
    local_items: [],       // [ item ]
    field_checks: {},      // { [place_id]: { [idx]: boolean } }
    pre_fact_checks: {},   // { [place_id]: { [idx]: 'match' | 'diff' } }
    outbox: [],
    view: 'home',          // 'home' | 'place' | 'audit'
    activeDay: 1,
    activePlaceId: null,
    auditDay: 1,
    selectedSetupAuthor: ''
  };

  /* -------------------- Utilities -------------------- */
  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function formatTimeHHMM(iso) {
    if (!iso) return '미동기화';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '미동기화';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  function calcSlopeInfo(degRaw) {
    if (degRaw === '' || degRaw === null || degRaw === undefined) return null;
    const deg = Number(degRaw);
    if (!Number.isFinite(deg) || deg < 0) return null;
    const pct = Math.tan((deg * Math.PI) / 180) * 100;
    if (pct < 5) {
      return { pct, cls: 'slope-ok', label: `${pct.toFixed(1)}% · 완만 (<5%)` };
    }
    if (pct <= 8.3) {
      return { pct, cls: 'slope-warn', label: `${pct.toFixed(1)}% · 보호자 권장 (5~8.3%)` };
    }
    return { pct, cls: 'slope-bad', label: `${pct.toFixed(1)}% · 가파름 (>8.3%, 1/12 초과)` };
  }

  function normVal(val) {
    if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean).sort().join('|');
    if (val === null || val === undefined) return '';
    return String(val).trim();
  }

  function makeSlug(label) {
    const ascii = String(label || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 14);
    if (ascii) return ascii;
    return 'item_' + Math.abs(Array.from(String(label || 'x')).reduce((a, ch) => ((a << 5) - a + ch.charCodeAt(0)) | 0, 0)).toString(36).slice(0, 8);
  }

  function getActiveWebappUrl() {
    return (state.meta.webapp_url_override || CONFIG.WEBAPP_URL || '').trim();
  }

  /* -------------------- IndexedDB -------------------- */
  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (ev) => {
        const d = ev.target.result;
        if (!d.objectStoreNames.contains('outbox')) {
          d.createObjectStore('outbox', { keyPath: 'client_id' });
        }
        if (!d.objectStoreNames.contains('cache')) {
          d.createObjectStore('cache', { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function idbGet(storeName, key) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function idbPut(storeName, val) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(val);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function idbDelete(storeName, key) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function idbGetAll(storeName) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveCache(key, value) {
    await idbPut('cache', { key, value, updated_at: nowIso() });
  }

  async function loadCache(key, fallback) {
    const row = await idbGet('cache', key);
    return row ? row.value : fallback;
  }

  /* -------------------- Merged Data Accessors -------------------- */
  function getPlaces() {
    const map = new Map();
    const seedList = Array.isArray(state.seed.places) ? state.seed.places : [];
    const remoteList = (state.bundle && Array.isArray(state.bundle.places) && state.bundle.places.length)
      ? state.bundle.places
      : [];
    // Keep every existing remote place_id (data safety), append new seed place_ids (e.g. P19),
    // and reconcile updated day/seq/time/lat/lng from seed so v12 order shows immediately.
    remoteList.forEach((p) => {
      if (p && p.place_id) map.set(p.place_id, Object.assign({}, p));
    });
    seedList.forEach((sp) => {
      if (!sp || !sp.place_id) return;
      if (map.has(sp.place_id)) {
        const cur = map.get(sp.place_id);
        map.set(sp.place_id, Object.assign({}, cur, {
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
        map.set(sp.place_id, Object.assign({}, sp));
      }
    });
    return Array.from(map.values())
      .filter((p) => !p.hidden)
      .sort((a, b) => (Number(a.day) - Number(b.day)) || (Number(a.seq) - Number(b.seq)));
  }

  function getPlace(placeId) {
    return getPlaces().find((p) => p.place_id === placeId) || null;
  }

  function getItems() {
    const map = new Map();
    const base = (state.bundle && Array.isArray(state.bundle.items) && state.bundle.items.length)
      ? state.bundle.items
      : state.seed.items;
    base.forEach((it) => {
      if (it.active === false || it.active === 'FALSE') return;
      map.set(it.item_id, it);
    });
    (state.local_items || []).forEach((it) => {
      map.set(it.item_id, it);
    });
    return Array.from(map.values()).sort((a, b) => (Number(a.order) || 9999) - (Number(b.order) || 9999));
  }

  function getApplicableItems(place) {
    if (!place) return [];
    return getItems().filter((it) => {
      const pts = Array.isArray(it.place_types) ? it.place_types : [];
      return pts.includes(place.type) || pts.includes(place.place_id);
    });
  }

  function getPreResearch(placeId) {
    if (state.bundle && state.bundle.pre_research && state.bundle.pre_research[placeId]) {
      return state.bundle.pre_research[placeId];
    }
    return state.seed.pre_research[placeId] || { icons: {}, facts: [], field_check: [] };
  }

  function getRecord(placeId, itemId) {
    const srv = state.bundle && state.bundle.records && state.bundle.records[placeId]
      ? state.bundle.records[placeId][itemId]
      : null;
    const loc = state.local_records[placeId] ? state.local_records[placeId][itemId] : null;
    if (srv && loc) {
      return String(loc.client_ts || '') >= String(srv.client_ts || '') ? loc : srv;
    }
    return loc || srv || null;
  }

  function getConflicts(placeId, itemId) {
    const list = (state.seen_values[placeId] && state.seen_values[placeId][itemId]) || [];
    const byVal = new Map();
    list.forEach((entry) => {
      const nv = normVal(entry.value);
      if (!nv) return;
      if (!byVal.has(nv) || String(entry.client_ts || '') > String(byVal.get(nv).client_ts || '')) {
        byVal.set(nv, entry);
      }
    });
    return byVal.size >= 2 ? Array.from(byVal.values()).sort((a, b) => String(b.client_ts).localeCompare(String(a.client_ts))) : [];
  }

  function placeHasConflict(place) {
    return getApplicableItems(place).some((it) => getConflicts(place.place_id, it.item_id).length >= 2);
  }

  function getSegmentsForPlace(placeId) {
    const map = new Map();
    (state.seed.segments || []).forEach((s) => {
      if (s.place_id === placeId) map.set(s.segment_id, Object.assign({}, s));
    });
    if (state.bundle && Array.isArray(state.bundle.segments)) {
      state.bundle.segments.forEach((s) => {
        if (s.place_id === placeId) map.set(s.segment_id, Object.assign({}, s));
      });
    }
    Object.values(state.local_segments || {}).forEach((s) => {
      if (s.place_id === placeId) map.set(s.segment_id, Object.assign({}, s));
    });
    return Array.from(map.values()).sort((a, b) => (a.group_id + String(a.step)).localeCompare(b.group_id + String(b.step)));
  }

  function getPhotosForPlace(placeId) {
    const map = new Map();
    if (state.bundle && Array.isArray(state.bundle.photos)) {
      state.bundle.photos.forEach((p) => {
        if (p.place_id === placeId) map.set(p.client_id, Object.assign({ synced: true }, p));
      });
    }
    (state.local_photos || []).forEach((p) => {
      if (p.place_id === placeId) {
        const prev = map.get(p.client_id) || {};
        map.set(p.client_id, Object.assign({}, prev, p));
      }
    });
    return Array.from(map.values()).sort((a, b) => String(b.client_ts || '').localeCompare(String(a.client_ts || '')));
  }

  function getVoicesForPlace(placeId) {
    const map = new Map();
    if (state.bundle && Array.isArray(state.bundle.voices)) {
      state.bundle.voices.forEach((v) => {
        if (v.place_id === placeId) map.set(v.client_id, v);
      });
    }
    (state.local_voices || []).forEach((v) => {
      if (v.place_id === placeId) map.set(v.client_id, v);
    });
    return Array.from(map.values()).sort((a, b) => String(b.client_ts || '').localeCompare(String(a.client_ts || '')));
  }

  function getDayVoices(day) {
    const map = new Map();
    const targetDay = Number(day);
    if (state.bundle && Array.isArray(state.bundle.voices)) {
      state.bundle.voices.forEach((v) => {
        if (Number(v.day) === targetDay) map.set(v.client_id, v);
      });
    }
    (state.local_voices || []).forEach((v) => {
      if (Number(v.day) === targetDay) map.set(v.client_id, v);
    });
    return Array.from(map.values());
  }

  function getPendingCountForPlace(placeId) {
    return state.outbox.filter((o) => o.data && o.data.place_id === placeId).length;
  }

  function getRequiredProgress(place) {
    const reqItems = getApplicableItems(place).filter((it) => it.required);
    let done = 0;
    const missing = [];
    reqItems.forEach((it) => {
      const rec = getRecord(place.place_id, it.item_id);
      if (rec && normVal(rec.value) !== '') {
        done += 1;
      } else {
        missing.push(it);
      }
    });
    return { done, total: reqItems.length, missing };
  }

  /* -------------------- Conflict & Outbox Recording -------------------- */
  function trackSeenValue(placeId, itemId, author, value, clientTs) {
    const nv = normVal(value);
    if (!nv) return;
    if (!state.seen_values[placeId]) state.seen_values[placeId] = {};
    if (!state.seen_values[placeId][itemId]) state.seen_values[placeId][itemId] = [];
    const arr = state.seen_values[placeId][itemId];
    const who = author || '작성자';
    const existing = arr.find((e) => e.author === who && normVal(e.value) === nv);
    if (existing) {
      if (String(clientTs || '') > String(existing.client_ts || '')) existing.client_ts = clientTs;
    } else {
      arr.push({ author: who, value, client_ts: clientTs || nowIso() });
    }
  }

  async function enqueueOp(op, data, clientId) {
    const cid = clientId || uuid();
    const item = {
      client_id: cid,
      op,
      data,
      created_at: nowIso(),
      attempts: 0,
      next_retry_at: 0,
      last_error: ''
    };
    await idbPut('outbox', item);
    state.outbox = await idbGetAll('outbox');
    renderStatusBar();
    return cid;
  }

  async function recordValue(placeId, itemId, value, note) {
    const ts = nowIso();
    const prev = getRecord(placeId, itemId) || {};
    const finalNote = note !== undefined ? note : (prev.note || '');
    const entry = {
      value,
      note: finalNote,
      author: state.meta.author || '익명',
      client_ts: ts,
      pending: true
    };
    if (!state.local_records[placeId]) state.local_records[placeId] = {};
    state.local_records[placeId][itemId] = entry;
    trackSeenValue(placeId, itemId, entry.author, value, ts);
    await saveCache('local_records', state.local_records);
    await saveCache('seen_values', state.seen_values);
    await enqueueOp('record', {
      place_id: placeId,
      item_id: itemId,
      value,
      note: finalNote,
      client_ts: ts
    });
    updateSaveHint('로컬 저장 완료 (업로드 대기)');
    updatePlaceProgressBadge(placeId);
  }

  function updatePlaceProgressBadge(placeId) {
    if (state.view !== 'place' || state.activePlaceId !== placeId) return;
    const place = getPlace(placeId);
    const badge = document.querySelector('.detail-header .badge');
    if (!place || !badge) return;
    const prog = getRequiredProgress(place);
    badge.textContent = `필수 ${prog.done}/${prog.total}`;
    badge.className = `badge ${prog.done === prog.total && prog.total > 0 ? 'badge-ok' : 'badge-progress'}`;
  }

  function scheduleRecordSave(placeId, itemId, value, note) {
    const key = `${placeId}::${itemId}`;
    clearTimeout(debounceTimers.get(key));
    pendingFlushes.set(key, () => recordValue(placeId, itemId, value, note));
    updateSaveHint('입력 중… 자동 저장 대기');
    debounceTimers.set(key, setTimeout(async () => {
      debounceTimers.delete(key);
      const fn = pendingFlushes.get(key);
      pendingFlushes.delete(key);
      if (fn) await fn();
    }, 1000));
  }

  async function flushPendingSaves() {
    const tasks = [];
    for (const [key, fn] of pendingFlushes.entries()) {
      clearTimeout(debounceTimers.get(key));
      debounceTimers.delete(key);
      tasks.push(fn());
    }
    pendingFlushes.clear();
    if (tasks.length) {
      await Promise.all(tasks);
      showToast('저장되었습니다.');
    } else {
      showToast('모든 항목이 저장되어 있습니다.');
    }
    updateSaveHint('저장 완료 · 자동 저장 켜짐');
    if (navigator.onLine && getActiveWebappUrl()) {
      syncNow(false);
    }
  }

  function updateSaveHint(text) {
    const el = document.getElementById('saveHint');
    if (el) el.textContent = text;
  }

  /* -------------------- Photo Compression -------------------- */
  async function compressPhoto(file) {
    let source = null;
    let width = 0;
    let height = 0;
    let cleanup = () => {};

    if (typeof createImageBitmap === 'function') {
      try {
        source = await createImageBitmap(file, { imageOrientation: 'from-image' });
        width = source.width;
        height = source.height;
        cleanup = () => { if (source && source.close) source.close(); };
      } catch (_err) {
        source = null;
      }
    }

    if (!source) {
      const url = URL.createObjectURL(file);
      const img = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.src = url;
      });
      source = img;
      width = img.naturalWidth || img.width;
      height = img.naturalHeight || img.height;
      cleanup = () => URL.revokeObjectURL(url);
    }

    const attempts = [
      { maxDim: 1600, quality: 0.75 },
      { maxDim: 1400, quality: 0.65 },
      { maxDim: 1280, quality: 0.56 },
      { maxDim: 1024, quality: 0.50 }
    ];

    let dataUrl = '';
    let base64 = '';
    try {
      for (const opt of attempts) {
        const scale = Math.min(1, opt.maxDim / Math.max(width, height, 1));
        const cw = Math.max(1, Math.round(width * scale));
        const ch = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(source, 0, 0, cw, ch);
        dataUrl = canvas.toDataURL('image/jpeg', opt.quality);
        base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
        if (base64.length <= MAX_PHOTO_BASE64_CHARS) break;
      }
    } finally {
      cleanup();
    }

    const sizeKB = Math.round((base64.length * 0.75) / 1024);
    return { dataUrl, base64, sizeKB };
  }

  /* -------------------- Seed & Sync Engine -------------------- */
  async function loadSeeds() {
    const files = ['places', 'items', 'pre_research', 'segments', 'ja_cards'];
    for (const name of files) {
      try {
        const res = await fetch(`./seed/${name}.json`);
        if (res.ok) {
          state.seed[name] = await res.json();
        }
      } catch (err) {
        console.warn('[survey] seed load failed:', name, err);
      }
    }
    await saveCache('seed', state.seed);
  }

  async function pingServer(url) {
    const target = (url || getActiveWebappUrl()).trim();
    if (!target) return { ok: false, error: 'URL이 비어 있습니다.' };
    try {
      const sep = target.includes('?') ? '&' : '?';
      const res = await fetch(`${target}${sep}action=ping`, { method: 'GET', redirect: 'follow' });
      const data = await res.json();
      return data;
    } catch (err) {
      return { ok: false, error: String(err.message || err) };
    }
  }

  async function pullBundle() {
    const webappUrl = getActiveWebappUrl();
    if (!webappUrl || !navigator.onLine) return false;
    try {
      const sep = webappUrl.includes('?') ? '&' : '?';
      const res = await fetch(`${webappUrl}${sep}action=bundle`, { method: 'GET', redirect: 'follow' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data && Array.isArray(data.places)) {
        state.bundle = data;
        await saveCache('bundle', data);

        // Merge server records into seen_values for conflict detection
        if (data.records) {
          Object.keys(data.records).forEach((pid) => {
            Object.keys(data.records[pid]).forEach((iid) => {
              const r = data.records[pid][iid];
              trackSeenValue(pid, iid, r.author, r.value, r.client_ts);
            });
          });
          await saveCache('seen_values', state.seen_values);
        }

        // Remove local_items already reflected in server bundle
        if (Array.isArray(data.items)) {
          const srvIds = new Set(data.items.map((it) => it.item_id));
          state.local_items = state.local_items.filter((it) => !srvIds.has(it.item_id));
          await saveCache('local_items', state.local_items);
        }

        state.meta.last_sync_ts = nowIso();
        await saveCache('meta', state.meta);
        lastSyncError = '';
        return true;
      }
      return false;
    } catch (err) {
      lastSyncError = `불러오기 실패: ${err.message || err}`;
      return false;
    }
  }

  async function syncNow(manual = false) {
    if (syncInFlight) return;
    const webappUrl = getActiveWebappUrl();
    state.outbox = await idbGetAll('outbox');
    renderStatusBar();

    if (!webappUrl) {
      if (manual) showToast('Apps Script URL이 아직 설정되지 않았습니다. 로컬에 안전하게 보관 중입니다.');
      return;
    }
    if (!navigator.onLine) {
      if (manual) showToast('오프라인 상태입니다. 연결되면 자동으로 올라갑니다.');
      return;
    }
    if (!state.meta.team_code) {
      if (manual) showToast('설정에서 팀 코드를 먼저 입력해 주세요.');
      return;
    }

    syncInFlight = true;
    renderStatusBar();
    let uploaded = 0;

    try {
      const nowMs = Date.now();
      const pending = state.outbox
        .filter((o) => manual || !o.next_retry_at || o.next_retry_at <= nowMs)
        .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));

      const photoOps = pending.filter((o) => o.op === 'photo');
      const otherOps = pending.filter((o) => o.op !== 'photo');

      // Build sequential batches: <=20 non-photo ops, then 1 photo per request
      const batches = [];
      for (let i = 0; i < otherOps.length; i += 20) {
        batches.push(otherOps.slice(i, i + 20));
      }
      photoOps.forEach((p) => batches.push([p]));

      for (const batch of batches) {
        const payload = {
          code: state.meta.team_code,
          device_id: state.meta.device_id,
          author: state.meta.author,
          ops: batch.map((o) => ({ op: o.op, client_id: o.client_id, data: o.data }))
        };

        try {
          const res = await fetch(webappUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload),
            redirect: 'follow'
          });
          const data = await res.json();

          if (!data.ok && data.error === 'bad_code') {
            authErrorMsg = '팀 코드가 틀렸습니다. ⚙️ 설정에서 팀 코드를 확인해 주세요.';
            renderAlert();
            break;
          }

          if (!data.ok) {
            throw new Error(data.error || 'server_error');
          }

          authErrorMsg = '';
          const results = Array.isArray(data.results) ? data.results : [];
          for (const r of results) {
            if (r.ok) {
              await idbDelete('outbox', r.client_id);
              uploaded += 1;
              if (r.url) {
                const ph = state.local_photos.find((p) => p.client_id === r.client_id);
                if (ph) {
                  ph.url = r.url;
                  ph.synced = true;
                }
              } else {
                const ph = state.local_photos.find((p) => p.client_id === r.client_id);
                if (ph) ph.synced = true;
              }
            } else {
              const target = batch.find((o) => o.client_id === r.client_id);
              if (target) {
                target.attempts = (target.attempts || 0) + 1;
                target.next_retry_at = Date.now() + Math.min(300000, 3000 * Math.pow(2, target.attempts - 1));
                target.last_error = r.error || 'op_failed';
                await idbPut('outbox', target);
              }
            }
          }
          await saveCache('local_photos', state.local_photos);
        } catch (err) {
          lastSyncError = String(err.message || err);
          for (const target of batch) {
            target.attempts = (target.attempts || 0) + 1;
            target.next_retry_at = Date.now() + Math.min(300000, 3000 * Math.pow(2, target.attempts - 1));
            target.last_error = lastSyncError;
            await idbPut('outbox', target);
          }
        }
      }

      if (!authErrorMsg) {
        await pullBundle();
      }
      state.outbox = await idbGetAll('outbox');

      if (manual) {
        if (authErrorMsg) {
          showToast('팀 코드가 틀려 업로드가 중단되었습니다.');
        } else if (uploaded > 0) {
          showToast(`${uploaded}건 업로드 및 동기화 완료!`);
        } else {
          showToast(state.outbox.length ? `대기 ${state.outbox.length}건 (재시도 예정)` : '최신 상태입니다.');
        }
      }
    } finally {
      syncInFlight = false;
      renderAlert();
      renderStatusBar();
      if (state.view === 'home' || state.view === 'audit') {
        renderCurrentView();
      }
    }
  }

  /* -------------------- UI Rendering -------------------- */
  function renderStatusBar() {
    const mainEl = document.getElementById('statusMain');
    const subEl = document.getElementById('statusSub');
    if (!mainEl || !subEl) return;

    const totalPending = state.outbox.length;
    const photoPending = state.outbox.filter((o) => o.op === 'photo').length;
    const pendingText = photoPending > 0 ? `대기 ${totalPending}건(사진 ${photoPending})` : `대기 ${totalPending}건`;

    if (syncInFlight) {
      mainEl.textContent = `🔄 동기화 중 · ${pendingText}`;
    } else if (navigator.onLine) {
      mainEl.textContent = `🟢 온라인 · ${pendingText}`;
    } else {
      mainEl.textContent = `📱 오프라인 · ${pendingText}`;
    }

    const urlSet = Boolean(getActiveWebappUrl());
    if (!urlSet) {
      subEl.textContent = '로컬 저장 모드 (시트 URL 미연결)';
    } else if (lastSyncError && !authErrorMsg) {
      subEl.textContent = `마지막 동기화: ${formatTimeHHMM(state.meta.last_sync_ts)} · 연결 지연`;
    } else {
      subEl.textContent = `마지막 동기화: ${formatTimeHHMM(state.meta.last_sync_ts)}`;
    }
  }

  function renderAlert() {
    const el = document.getElementById('alertContainer');
    if (!el) return;
    if (authErrorMsg) {
      el.classList.remove('hidden');
      el.innerHTML = `<div class="alert-banner error"><span>⛔ ${esc(authErrorMsg)}</span><button type="button" class="btn-secondary" style="min-height:36px;padding:0 10px;" onclick="document.getElementById('btnSettings').click()">설정</button></div>`;
    } else if (!getActiveWebappUrl()) {
      el.classList.remove('hidden');
      el.innerHTML = `<div class="alert-banner info"><span>ℹ️ 구글 시트 URL 미연결 — 기기에 임시 저장됩니다. 배포 후 ⚙️ 설정에서 연결하세요.</span></div>`;
    } else {
      el.classList.add('hidden');
      el.innerHTML = '';
    }
  }

  function renderNav() {
    const navHome = document.getElementById('navHome');
    const navAudit = document.getElementById('navAudit');
    if (navHome) navHome.classList.toggle('active', state.view === 'home' || state.view === 'place');
    if (navAudit) navAudit.classList.toggle('active', state.view === 'audit');

    const saveBar = document.getElementById('stickySaveBar');
    const main = document.getElementById('mainContainer');
    const showSave = state.view === 'place';
    saveBar.classList.toggle('hidden', !showSave);
    main.classList.toggle('has-sticky-save', showSave);
  }

  function renderCurrentView() {
    renderNav();
    renderStatusBar();
    renderAlert();
    if (state.view === 'home') renderHome();
    else if (state.view === 'place') renderPlace(state.activePlaceId);
    else if (state.view === 'audit') renderAudit();
  }

  function renderHome() {
    const container = document.getElementById('mainContainer');
    const places = getPlaces();
    const dayPlaces = places.filter((p) => Number(p.day) === Number(state.activeDay));
    const extraDay4 = Number(state.activeDay) === 3 ? places.filter((p) => Number(p.day) === 4) : [];

    const cardHtml = (p) => {
      const prog = getRequiredProgress(p);
      const pct = prog.total ? Math.round((prog.done / prog.total) * 100) : 100;
      const photos = getPhotosForPlace(p.place_id);
      const pending = getPendingCountForPlace(p.place_id);
      const hasConflict = placeHasConflict(p);
      return `
        <button type="button" class="place-card" data-place-id="${esc(p.place_id)}">
          <div class="place-card-top">
            <span class="place-time">${esc(p.time || '')}</span>
            <span class="type-badge">${esc(TYPE_LABELS[p.type] || p.type)}</span>
          </div>
          <h3 class="place-name">${esc(p.name)}</h3>
          ${p.name_ja ? `<div class="place-ja">${esc(p.name_ja)}</div>` : ''}
          <div class="place-meta">
            <span class="badge ${prog.done === prog.total && prog.total > 0 ? 'badge-ok' : 'badge-progress'}">필수 ${prog.done}/${prog.total}</span>
            <span class="badge badge-photo">📷 ${photos.length}</span>
            ${pending > 0 ? `<span class="badge badge-pending">대기 ${pending}</span>` : ''}
            ${hasConflict ? `<span class="badge badge-conflict">⚠ 값 2개+</span>` : ''}
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        </button>
      `;
    };

    container.innerHTML = `
      <div class="quick-links">
        <div class="quick-links-group">
          <a class="pill-link" href="../guidebook/">📖 리플릿 미리보기</a>
          <a class="pill-link" href="../">🗺️ 3D 맵</a>
        </div>
        <span class="user-pill">👤 ${esc(state.meta.author)}</span>
      </div>

      <div class="day-tabs" role="tablist" aria-label="일정 선택">
        <button type="button" class="day-tab ${state.activeDay === 1 ? 'active' : ''}" data-day="1"><strong>DAY 1</strong><span>12/20 (일)</span></button>
        <button type="button" class="day-tab ${state.activeDay === 2 ? 'active' : ''}" data-day="2"><strong>DAY 2</strong><span>12/21 (월)</span></button>
        <button type="button" class="day-tab ${state.activeDay === 3 ? 'active' : ''}" data-day="3"><strong>DAY 3</strong><span>12/22~23</span></button>
      </div>

      <div id="placeList">
        ${dayPlaces.map(cardHtml).join('')}
        ${extraDay4.length ? `<div class="section-divider">12/23 (수) 부산 도착</div>${extraDay4.map(cardHtml).join('')}` : ''}
      </div>
    `;

    container.querySelectorAll('.day-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeDay = Number(btn.dataset.day);
        renderHome();
      });
    });

    container.querySelectorAll('.place-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        openPlace(btn.dataset.placeId);
      });
    });
  }

  function openPlace(placeId) {
    const place = getPlace(placeId);
    if (!place) return;
    state.activePlaceId = placeId;
    state.view = 'place';
    state.activeDay = Number(place.day) === 4 ? 3 : Number(place.day);
    location.hash = `place=${placeId}`;
    window.scrollTo(0, 0);
    renderCurrentView();
  }

  function renderItemControl(place, it) {
    const pid = place.place_id;
    const rec = getRecord(pid, it.item_id) || {};
    const val = rec.value !== undefined && rec.value !== null ? rec.value : '';
    const note = rec.note || '';
    const conflicts = getConflicts(pid, it.item_id);
    const isSlope = it.item_id === 'max_slope_deg' || it.item_id === 'entry_ramp_slope';
    const isIcon = it.item_id.startsWith('icon_');
    let inputHtml = '';

    if (it.type === 'number') {
      const slopeInfo = isSlope ? calcSlopeInfo(val) : null;
      inputHtml = `
        <div class="num-row">
          <input type="number" inputmode="decimal" step="any" data-item-id="${esc(it.item_id)}" data-input-type="number" value="${esc(val)}" placeholder="숫자 입력" />
          ${it.unit ? `<span class="unit-pill">${esc(it.unit)}</span>` : ''}
        </div>
        ${isSlope ? `<div class="slope-output" data-slope-for="${esc(it.item_id)}">${slopeInfo ? `<span class="slope-badge ${slopeInfo.cls}">${esc(slopeInfo.label)}</span>` : '<span style="display:inline-block;margin-top:6px;font-size:12px;color:#64748b;">각도(°) 입력 시 %와 단계 색이 자동 표시됩니다.</span>'}</div>` : ''}
      `;
    } else if (it.type === 'choice') {
      const opts = Array.isArray(it.options) ? it.options : [];
      inputHtml = `<div class="choice-grid">` + opts.map((opt) => {
        const active = String(val) === String(opt);
        const label = isIcon ? (ICON_VALUE_LABELS[opt] || opt) : opt;
        const valCls = isIcon ? `val-${opt}` : '';
        return `<button type="button" class="choice-btn ${active ? 'active' : ''} ${valCls}" data-item-id="${esc(it.item_id)}" data-choice-val="${esc(opt)}">${esc(label)}</button>`;
      }).join('') + `</div>`;
    } else if (it.type === 'multi') {
      const opts = Array.isArray(it.options) ? it.options : [];
      const selected = Array.isArray(val) ? val : (String(val || '').split('|').map((s) => s.trim()).filter(Boolean));
      inputHtml = `<div class="choice-grid">` + opts.map((opt) => {
        const active = selected.includes(opt);
        return `<button type="button" class="choice-btn ${active ? 'active' : ''}" data-item-id="${esc(it.item_id)}" data-multi-val="${esc(opt)}">${esc(opt)}</button>`;
      }).join('') + `</div>`;
    } else if (it.type === 'longtext') {
      inputHtml = `<textarea data-item-id="${esc(it.item_id)}" data-input-type="text" placeholder="${esc(it.hint || '입력')}">${esc(val)}</textarea>`;
    } else {
      inputHtml = `<input type="text" data-item-id="${esc(it.item_id)}" data-input-type="text" value="${esc(val)}" placeholder="${esc(it.hint || '입력')}" />`;
    }

    const conflictHtml = conflicts.length >= 2
      ? `<div class="conflict-box"><strong>⚠ 값 ${conflicts.length}개 충돌</strong> (최신 시각 기준 반영)<br>${conflicts.map((c) => `· ${esc(c.author)}: <b>${esc(normVal(c.value))}</b> <small>(${esc(formatTimeHHMM(c.client_ts))})</small>`).join('<br>')}</div>`
      : '';

    return `
      <div class="item-box" id="item-${esc(it.item_id)}">
        <div class="item-head">
          <span class="item-label">${esc(it.label)}${it.required ? '<span class="req-dot">● 필수</span>' : ''}</span>
          ${conflicts.length >= 2 ? `<span class="badge badge-conflict">⚠ 값 ${conflicts.length}개</span>` : (rec.pending ? '<span class="badge badge-pending">대기</span>' : '')}
        </div>
        ${it.hint && it.type !== 'text' && it.type !== 'longtext' ? `<div class="item-hint">${esc(it.hint)}</div>` : ''}
        ${inputHtml}
        ${conflictHtml}
        <button type="button" class="note-toggle" data-note-toggle="${esc(it.item_id)}">${note ? '📝 메모 수정' : '+ 메모 추가'}</button>
        <div class="note-input ${note ? '' : 'hidden'}" data-note-wrap="${esc(it.item_id)}">
          <input type="text" data-note-for="${esc(it.item_id)}" value="${esc(note)}" placeholder="측정 위치나 특이사항 메모" />
        </div>
      </div>
    `;
  }

  function renderPlace(placeId) {
    const place = getPlace(placeId);
    const container = document.getElementById('mainContainer');
    if (!place) {
      state.view = 'home';
      renderHome();
      return;
    }

    const pre = getPreResearch(placeId);
    const items = getApplicableItems(place);
    const prog = getRequiredProgress(place);
    const segments = getSegmentsForPlace(placeId);
    const photos = getPhotosForPlace(placeId);
    const voices = getVoicesForPlace(placeId);
    const fChecks = state.field_checks[placeId] || {};
    const factChecks = state.pre_fact_checks[placeId] || {};

    // ① Pre-research verification
    const preVerifiedRec = getRecord(placeId, 'pre_verified') || {};
    const preDiffRec = getRecord(placeId, 'pre_diff_note') || {};
    const factsHtml = (pre.facts && pre.facts.length)
      ? pre.facts.map((f, idx) => {
        const st = factChecks[idx] || '';
        return `
          <div class="fact-item">
            <div class="fact-text">${esc(f.text)}</div>
            ${f.source_url ? `<a class="fact-src" href="${esc(f.source_url)}" target="_blank" rel="noopener noreferrer">출처: ${esc(f.source_title || f.source_url)} ↗</a>` : ''}
            <div class="fact-actions">
              <button type="button" class="chip-btn btn-match ${st === 'match' ? 'active' : ''}" data-fact-idx="${idx}" data-fact-st="match">○ 맞음</button>
              <button type="button" class="chip-btn btn-diff ${st === 'diff' ? 'active' : ''}" data-fact-idx="${idx}" data-fact-st="diff">△ 다름(메모)</button>
            </div>
          </div>
        `;
      }).join('')
      : '<p style="font-size:14px;color:#64748b;margin:0 0 8px;">등록된 사전조사 항목이 없습니다. 현장에서 새로 기록해 주세요.</p>';

    const fieldCheckHtml = (pre.field_check && pre.field_check.length)
      ? `<div class="sec-subtitle">현장 확인 체크리스트</div>` + pre.field_check.map((txt, idx) => `
          <label class="check-row">
            <input type="checkbox" data-fcheck-idx="${idx}" ${fChecks[idx] ? 'checked' : ''} />
            <span>${esc(txt)}</span>
          </label>
        `).join('')
      : '';

    // ② Measurements grouped by section
    const measureItems = items.filter((it) => !DEDICATED_ITEM_IDS.has(it.item_id));
    const groups = new Map();
    measureItems.forEach((it) => {
      const sec = it.section || '기타';
      if (!groups.has(sec)) groups.set(sec, []);
      groups.get(sec).push(it);
    });
    const orderedSections = Array.from(groups.keys()).sort((a, b) => {
      const ia = SECTION_ORDER.indexOf(a);
      const ib = SECTION_ORDER.indexOf(b);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
    const measurementsHtml = orderedSections.map((sec) => `
      <div class="sec-subtitle">${esc(sec)}</div>
      ${groups.get(sec).map((it) => renderItemControl(place, it)).join('')}
    `).join('');

    // ③ Segments
    const segmentsHtml = segments.length ? `
      <details class="sec-card" open>
        <summary><span>③ 이동 구간 (${segments.length}단계)</span><span>▾</span></summary>
        <div class="sec-body">
          <p style="font-size:13px;color:#475569;margin:0 0 10px;">${esc(segments[0].group_title || '이동 구간 단계별 가능 여부')}</p>
          ${segments.map((s) => `
            <div class="seg-card" data-seg-id="${esc(s.segment_id)}">
              <div class="seg-label">${esc(s.step)}. ${esc(s.label)}</div>
              <div class="seg-btns">
                ${['○', '△', '✕', '?'].map((st) => `<button type="button" class="seg-btn ${s.status === st ? 'active' : ''}" data-seg-id="${esc(s.segment_id)}" data-st="${st}">${st}</button>`).join('')}
              </div>
              <input type="text" data-seg-note="${esc(s.segment_id)}" value="${esc(s.note || '')}" placeholder="메모 (예: 물때 따라 경사 변화)" />
            </div>
          `).join('')}
        </div>
      </details>
    ` : '';

    // ④ Photos
    const photosHtml = PHOTO_ROLES.map((role) => {
      const rolePhotos = photos.filter((p) => p.role === role.id);
      return `
        <div class="photo-slot">
          <div class="photo-slot-head">
            <span class="photo-slot-title">${esc(role.label)} (${rolePhotos.length})</span>
            <label class="file-btn">
              📷 사진 추가
              <input type="file" accept="image/*" multiple data-photo-role="${esc(role.id)}" style="display:none;" />
            </label>
          </div>
          ${rolePhotos.length ? `
            <div class="photo-grid">
              ${rolePhotos.map((ph) => `
                <div class="photo-thumb-card">
                  <img src="${esc(ph.dataUrl || ph.url || '')}" alt="${esc(role.label)} 사진" loading="lazy" />
                  <div class="photo-thumb-meta">
                    ${ph.synced ? '✅ 업로드됨' : '⏳ 대기 중'}${ph.sizeKB ? ` · ${ph.sizeKB}KB` : ''}
                  </div>
                </div>
              `).join('')}
            </div>
          ` : '<div style="font-size:12px;color:#64748b;">카메라 앱으로 찍은 뒤 갤러리에서 선택하면 원본이 폰에 남습니다.</div>'}
        </div>
      `;
    }).join('');

    // ⑤ Voices
    const voicesByPersona = (persona) => voices.filter((v) => v.persona === persona);
    const renderVoiceBox = (persona, title, color) => `
      <div class="voice-card">
        <div class="item-label" style="margin-bottom:6px;color:${color};">${esc(title)}</div>
        <div class="voice-list">
          ${voicesByPersona(persona).map((v) => `<div class="voice-item" style="border-left-color:${color};">${esc(v.text)}<small>${esc(v.author || '')} · ${esc(formatTimeHHMM(v.client_ts))}</small></div>`).join('') || '<div style="font-size:12px;color:#64748b;margin-bottom:6px;">아직 기록이 없습니다.</div>'}
        </div>
        <textarea data-voice-input="${persona}" placeholder="들은 그대로 적어 주세요"></textarea>
        <button type="button" class="btn-secondary" style="margin-top:8px;width:100%;background:${color};color:#fff;" data-voice-submit="${persona}">한마디 추가</button>
      </div>
    `;

    // ⑥ Summary / Memo
    const oneLineRec = getRecord(placeId, 'one_line') || {};
    const tipsRec = getRecord(placeId, 'tips') || {};
    const cautionsRec = getRecord(placeId, 'cautions') || {};

    container.innerHTML = `
      <div class="detail-header">
        <div class="detail-nav">
          <button type="button" class="btn-back" id="btnBackHome">← 목록</button>
          <span class="badge ${prog.done === prog.total && prog.total > 0 ? 'badge-ok' : 'badge-progress'}">필수 ${prog.done}/${prog.total}</span>
        </div>
        <h1 class="detail-title">${esc(place.name)}</h1>
        <div class="detail-sub">${esc(place.time || '')}${place.name_ja ? ` · ${esc(place.name_ja)}` : ''} · ${esc(TYPE_LABELS[place.type] || place.type)}</div>
      </div>

      <details class="sec-card" open>
        <summary><span>① 사전조사 확인</span><span>▾</span></summary>
        <div class="sec-body">
          ${factsHtml}
          <div class="item-box">
            <div class="item-head"><span class="item-label">확인 결과<span class="req-dot">● 필수</span></span></div>
            <div class="choice-grid">
              ${['모두 맞음', '일부 다름', '다름'].map((opt) => `<button type="button" class="choice-btn ${preVerifiedRec.value === opt ? 'active' : ''}" data-item-id="pre_verified" data-choice-val="${esc(opt)}">${esc(opt)}</button>`).join('')}
            </div>
          </div>
          <div class="item-box">
            <label class="item-label" for="preDiffNoteInput">사전조사와 다른 점</label>
            <textarea id="preDiffNoteInput" data-item-id="pre_diff_note" data-input-type="text" style="margin-top:6px;" placeholder="다른 점이 있으면 적어 주세요">${esc(preDiffRec.value || '')}</textarea>
          </div>
          ${fieldCheckHtml}
        </div>
      </details>

      <details class="sec-card" open>
        <summary><span>② 실측 (${measureItems.length}개)</span><span>▾</span></summary>
        <div class="sec-body">${measurementsHtml}</div>
      </details>

      ${segmentsHtml}

      <details class="sec-card" open>
        <summary><span>④ 사진 (${photos.length}장)</span><span>▾</span></summary>
        <div class="sec-body">${photosHtml}</div>
      </details>

      <details class="sec-card" open>
        <summary><span>⑤ 당사자 한마디</span><span>▾</span></summary>
        <div class="sec-body">
          <p style="font-size:13px;color:#475569;margin:0 0 10px;">평가·요약하지 말고 <strong>들은 그대로</strong> 적어 주세요.</p>
          ${renderVoiceBox('wheelchair', '휠체어 이용 참가자', '#1f7fd1')}
          ${renderVoiceBox('visual', '시각장애 참가자', '#d9730d')}
        </div>
      </details>

      <details class="sec-card" open>
        <summary><span>⑥ 요약 · 메모</span><span>▾</span></summary>
        <div class="sec-body">
          <div class="item-box">
            <div class="item-head">
              <label class="item-label" for="oneLineInput">가이드북 한 줄 요약<span class="req-dot">● 필수</span></label>
              <span id="oneLineCount" style="font-size:12px;color:#64748b;">${String(oneLineRec.value || '').length}/40자</span>
            </div>
            <input id="oneLineInput" type="text" maxlength="60" data-item-id="one_line" data-input-type="text" value="${esc(oneLineRec.value || '')}" placeholder="40자 이내 핵심 사실" />
          </div>
          <div class="item-box">
            <label class="item-label" for="tipsInput">꿀팁 (이렇게 하면 편해요)</label>
            <textarea id="tipsInput" data-item-id="tips" data-input-type="text" style="margin-top:6px;" placeholder="줄바꿈으로 여러 개 입력">${esc(tipsRec.value || '')}</textarea>
          </div>
          <div class="item-box">
            <label class="item-label" for="cautionsInput">주의사항</label>
            <textarea id="cautionsInput" data-item-id="cautions" data-input-type="text" style="margin-top:6px;" placeholder="줄바꿈으로 여러 개 입력">${esc(cautionsRec.value || '')}</textarea>
          </div>
        </div>
      </details>

      <button type="button" id="btnAddItemHere" class="btn-secondary" style="width:100%;margin-top:6px;min-height:48px;">➕ 이 장소에 항목 추가</button>
    `;

    bindPlaceEvents(place, pre);
  }

  function bindPlaceEvents(place, pre) {
    const pid = place.place_id;
    const container = document.getElementById('mainContainer');

    document.getElementById('btnBackHome').addEventListener('click', async () => {
      await flushQuietly();
      state.view = 'home';
      state.activePlaceId = null;
      history.replaceState(null, '', location.pathname + location.search);
      renderCurrentView();
    });

    document.getElementById('btnAddItemHere').addEventListener('click', () => {
      openAddItemModal('place');
    });

    // Fact check buttons
    container.querySelectorAll('[data-fact-idx]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const idx = btn.dataset.factIdx;
        const st = btn.dataset.factSt;
        if (!state.pre_fact_checks[pid]) state.pre_fact_checks[pid] = {};
        state.pre_fact_checks[pid][idx] = st;
        await saveCache('pre_fact_checks', state.pre_fact_checks);

        const totalFacts = (pre.facts || []).length;
        const vals = Object.values(state.pre_fact_checks[pid]);
        const diffCount = vals.filter((v) => v === 'diff').length;
        if (diffCount === 0 && vals.length === totalFacts && totalFacts > 0) {
          await recordValue(pid, 'pre_verified', '모두 맞음');
        } else if (diffCount > 0 && diffCount < totalFacts) {
          await recordValue(pid, 'pre_verified', '일부 다름');
        } else if (diffCount === totalFacts && totalFacts > 0) {
          await recordValue(pid, 'pre_verified', '다름');
        }
        renderPlace(pid);
        if (st === 'diff') {
          const noteEl = document.getElementById('preDiffNoteInput');
          if (noteEl) { noteEl.focus(); noteEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        }
      });
    });

    // Field check checkboxes
    container.querySelectorAll('[data-fcheck-idx]').forEach((cb) => {
      cb.addEventListener('change', async () => {
        if (!state.field_checks[pid]) state.field_checks[pid] = {};
        state.field_checks[pid][cb.dataset.fcheckIdx] = cb.checked;
        await saveCache('field_checks', state.field_checks);
      });
    });

    // Choice buttons
    container.querySelectorAll('[data-choice-val]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const iid = btn.dataset.itemId;
        const val = btn.dataset.choiceVal;
        btn.parentElement.querySelectorAll('[data-choice-val]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        await recordValue(pid, iid, val);
      });
    });

    // Multi choice buttons
    container.querySelectorAll('[data-multi-val]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const iid = btn.dataset.itemId;
        btn.classList.toggle('active');
        const selected = Array.from(btn.parentElement.querySelectorAll('[data-multi-val].active')).map((b) => b.dataset.multiVal);
        await recordValue(pid, iid, selected);
      });
    });

    // Number & text inputs (debounced 1s auto-save)
    container.querySelectorAll('[data-input-type]').forEach((input) => {
      input.addEventListener('input', () => {
        const iid = input.dataset.itemId;
        const raw = input.value;
        if (iid === 'one_line') {
          const c = document.getElementById('oneLineCount');
          if (c) c.textContent = `${raw.length}/40자`;
        }
        if (iid === 'max_slope_deg' || iid === 'entry_ramp_slope') {
          const out = container.querySelector(`[data-slope-for="${iid}"]`);
          const info = calcSlopeInfo(raw);
          if (out) {
            out.innerHTML = info
              ? `<span class="slope-badge ${info.cls}">${esc(info.label)}</span>`
              : '<span style="display:inline-block;margin-top:6px;font-size:12px;color:#64748b;">각도(°) 입력 시 %와 단계 색이 자동 표시됩니다.</span>';
          }
        }
        const value = input.dataset.inputType === 'number' && raw !== '' ? Number(raw) : raw;
        scheduleRecordSave(pid, iid, value);
      });
    });

    // Note toggles & inputs
    container.querySelectorAll('[data-note-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wrap = container.querySelector(`[data-note-wrap="${btn.dataset.noteToggle}"]`);
        if (wrap) {
          wrap.classList.toggle('hidden');
          if (!wrap.classList.contains('hidden')) {
            const inp = wrap.querySelector('input');
            if (inp) inp.focus();
          }
        }
      });
    });
    container.querySelectorAll('[data-note-for]').forEach((input) => {
      input.addEventListener('input', () => {
        const iid = input.dataset.noteFor;
        const cur = getRecord(pid, iid) || {};
        scheduleRecordSave(pid, iid, cur.value !== undefined ? cur.value : '', input.value);
      });
    });

    // Segments
    const saveSeg = async (segId, statusOverride, noteOverride) => {
      const seg = getSegmentsForPlace(pid).find((s) => s.segment_id === segId);
      if (!seg) return;
      const updated = Object.assign({}, seg, {
        status: statusOverride !== undefined ? statusOverride : seg.status,
        note: noteOverride !== undefined ? noteOverride : seg.note,
        author: state.meta.author,
        client_ts: nowIso()
      });
      state.local_segments[segId] = updated;
      await saveCache('local_segments', state.local_segments);
      await enqueueOp('segment', {
        segment_id: updated.segment_id,
        group_id: updated.group_id,
        place_id: updated.place_id,
        group_title: updated.group_title,
        step: updated.step,
        label: updated.label,
        status: updated.status,
        note: updated.note,
        client_ts: updated.client_ts
      });
      updateSaveHint('이동 구간 저장 완료');
    };

    container.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const segId = btn.dataset.segId;
        btn.parentElement.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        await saveSeg(segId, btn.dataset.st, undefined);
      });
    });

    container.querySelectorAll('[data-seg-note]').forEach((input) => {
      input.addEventListener('input', () => {
        const segId = input.dataset.segNote;
        const key = `seg::${segId}`;
        clearTimeout(debounceTimers.get(key));
        pendingFlushes.set(key, () => saveSeg(segId, undefined, input.value));
        debounceTimers.set(key, setTimeout(async () => {
          debounceTimers.delete(key);
          const fn = pendingFlushes.get(key);
          pendingFlushes.delete(key);
          if (fn) await fn();
        }, 1000));
      });
    });

    // Photos
    container.querySelectorAll('input[data-photo-role]').forEach((inp) => {
      inp.addEventListener('change', async () => {
        const role = inp.dataset.photoRole;
        const files = Array.from(inp.files || []);
        if (!files.length) return;
        showToast(`사진 ${files.length}장 압축 중…`);
        for (const file of files) {
          try {
            const { dataUrl, base64, sizeKB } = await compressPhoto(file);
            const cid = uuid();
            const ts = nowIso();
            state.local_photos.unshift({
              client_id: cid,
              place_id: pid,
              role,
              caption: '',
              dataUrl,
              url: '',
              sizeKB,
              author: state.meta.author,
              client_ts: ts,
              synced: false
            });
            await saveCache('local_photos', state.local_photos);
            await enqueueOp('photo', {
              place_id: pid,
              role,
              caption: '',
              base64,
              client_ts: ts
            }, cid);
          } catch (err) {
            showToast(`사진 처리 실패: ${err.message || err}`);
          }
        }
        inp.value = '';
        renderPlace(pid);
        showToast('사진이 대기열에 저장되었습니다.');
        if (navigator.onLine && getActiveWebappUrl()) syncNow(false);
      });
    });

    // Voices
    container.querySelectorAll('[data-voice-submit]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const persona = btn.dataset.voiceSubmit;
        const ta = container.querySelector(`[data-voice-input="${persona}"]`);
        const text = (ta ? ta.value : '').trim();
        if (!text) {
          showToast('한마디 내용을 입력해 주세요.');
          return;
        }
        const cid = uuid();
        const ts = nowIso();
        const voice = {
          client_id: cid,
          place_id: pid,
          day: Number(place.day),
          persona,
          text,
          author: state.meta.author,
          client_ts: ts
        };
        state.local_voices.unshift(voice);
        await saveCache('local_voices', state.local_voices);
        await enqueueOp('voice', {
          place_id: pid,
          day: Number(place.day),
          persona,
          text,
          client_ts: ts
        }, cid);
        renderPlace(pid);
        showToast('한마디가 저장되었습니다.');
      });
    });
  }

  async function flushQuietly() {
    const tasks = [];
    for (const [key, fn] of pendingFlushes.entries()) {
      clearTimeout(debounceTimers.get(key));
      debounceTimers.delete(key);
      tasks.push(fn());
    }
    pendingFlushes.clear();
    if (tasks.length) await Promise.all(tasks);
  }

  function renderAudit() {
    const container = document.getElementById('mainContainer');
    const places = getPlaces();
    const dayPlaces = places.filter((p) => {
      const d = Number(p.day);
      return state.auditDay === 3 ? (d === 3 || d === 4) : d === state.auditDay;
    });

    let totalReq = 0;
    let totalDone = 0;
    dayPlaces.forEach((p) => {
      const pr = getRequiredProgress(p);
      totalReq += pr.total;
      totalDone += pr.done;
    });
    const pct = totalReq ? Math.round((totalDone / totalReq) * 100) : 0;
    const voices = getDayVoices(state.auditDay);
    const wcVoice = voices.filter((v) => v.persona === 'wheelchair').length;
    const viVoice = voices.filter((v) => v.persona === 'visual').length;

    container.innerHTML = `
      <div class="day-tabs">
        <button type="button" class="day-tab ${state.auditDay === 1 ? 'active' : ''}" data-audit-day="1"><strong>DAY 1</strong><span>12/20</span></button>
        <button type="button" class="day-tab ${state.auditDay === 2 ? 'active' : ''}" data-audit-day="2"><strong>DAY 2</strong><span>12/21</span></button>
        <button type="button" class="day-tab ${state.auditDay === 3 ? 'active' : ''}" data-audit-day="3"><strong>DAY 3</strong><span>12/22~23</span></button>
      </div>

      <div class="audit-summary">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong style="font-size:16px;">오늘 검수 (DAY ${state.auditDay})</strong>
          <button type="button" class="btn-sync" id="btnAuditSync">지금 올리기</button>
        </div>
        <div class="audit-stats">
          <div class="audit-stat"><strong>${pct}%</strong><span>필수 입력률</span></div>
          <div class="audit-stat"><strong>${state.outbox.length}</strong><span>업로드 대기</span></div>
          <div class="audit-stat"><strong>${wcVoice}/${viVoice}</strong><span>한마디 (휠/시)</span></div>
        </div>
      </div>

      ${dayPlaces.map((p) => {
        const pr = getRequiredProgress(p);
        const photos = getPhotosForPlace(p.place_id);
        const presentRoles = new Set(photos.map((ph) => ph.role));
        const missingRoles = REQUIRED_PHOTO_ROLES.filter((r) => !presentRoles.has(r));
        const roleLabel = (id) => (PHOTO_ROLES.find((r) => r.id === id) || {}).label || id;
        return `
          <div class="audit-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <strong style="font-size:16px;">${esc(p.name)}</strong>
              <button type="button" class="btn-secondary" style="min-height:38px;padding:0 12px;" data-jump-place="${esc(p.place_id)}">열기</button>
            </div>
            <div style="font-size:13px;color:#475569;margin-top:4px;">필수 ${pr.done}/${pr.total} · 사진 ${photos.length}장</div>
            ${pr.missing.length ? `<div class="missing-list">${pr.missing.map((m) => `<span class="missing-chip">빈칸: ${esc(m.label)}</span>`).join('')}</div>` : '<div style="font-size:12px;color:#1e8a5a;font-weight:700;margin-top:6px;">✅ 필수 항목 모두 입력됨</div>'}
            ${missingRoles.length ? `<div class="missing-list">${missingRoles.map((r) => `<span class="missing-chip photo">사진 없음: ${esc(roleLabel(r))}</span>`).join('')}</div>` : ''}
          </div>
        `;
      }).join('')}
    `;

    container.querySelectorAll('[data-audit-day]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.auditDay = Number(btn.dataset.auditDay);
        renderAudit();
      });
    });
    container.querySelectorAll('[data-jump-place]').forEach((btn) => {
      btn.addEventListener('click', () => openPlace(btn.dataset.jumpPlace));
    });
    document.getElementById('btnAuditSync').addEventListener('click', () => syncNow(true));
  }

  /* -------------------- Modals -------------------- */
  function openAddItemModal(defaultScope) {
    const modal = document.getElementById('addItemModal');
    const scopeEl = document.getElementById('newItemScope');
    if (defaultScope === 'place' && state.activePlaceId) {
      scopeEl.value = 'place';
    } else if (!state.activePlaceId) {
      scopeEl.value = 'all';
    }
    document.getElementById('newItemLabel').value = '';
    document.getElementById('newItemUnit').value = '';
    document.getElementById('newItemOptions').value = '';
    modal.classList.remove('hidden');
  }

  function closeAddItemModal() {
    document.getElementById('addItemModal').classList.add('hidden');
  }

  function syncNewItemTypeUI() {
    const t = document.getElementById('newItemType').value;
    document.getElementById('newItemUnitGroup').classList.toggle('hidden', t !== 'number');
    document.getElementById('newItemOptionsGroup').classList.toggle('hidden', t !== 'choice' && t !== 'multi');
  }

  async function submitNewItem() {
    const label = document.getElementById('newItemLabel').value.trim();
    if (!label) {
      showToast('항목 이름을 입력해 주세요.');
      return;
    }
    const type = document.getElementById('newItemType').value;
    const unit = type === 'number' ? document.getElementById('newItemUnit').value.trim() : '';
    const rawOpts = document.getElementById('newItemOptions').value;
    const options = (type === 'choice' || type === 'multi')
      ? rawOpts.split(/[,\n]/).map((s) => s.trim()).filter(Boolean)
      : [];
    if ((type === 'choice' || type === 'multi') && options.length === 0) {
      showToast('선택지를 1개 이상 입력해 주세요.');
      return;
    }
    const scope = document.getElementById('newItemScope').value;
    const activePlace = state.activePlaceId ? getPlace(state.activePlaceId) : null;
    let placeTypes = ALL_PLACE_TYPES.slice();
    if (scope === 'place' && activePlace) {
      placeTypes = [activePlace.place_id];
    } else if (scope === 'type' && activePlace) {
      placeTypes = [activePlace.type];
    }

    const rand4 = Math.floor(1000 + Math.random() * 9000);
    const itemId = `x_${makeSlug(label)}_${rand4}`;
    const newItem = {
      item_id: itemId,
      section: '현장추가',
      label,
      type,
      unit,
      options,
      hint: '',
      place_types: placeTypes,
      leaflet_use: '현장추가',
      who: state.meta.author || '현장',
      required: false,
      order: 9000 + state.local_items.length,
      origin: 'field',
      active: true
    };

    state.local_items.push(newItem);
    await saveCache('local_items', state.local_items);
    await enqueueOp('item_add', newItem);
    closeAddItemModal();
    showToast(`항목 "${label}" 추가됨`);
    renderCurrentView();
  }

  function openSettingsModal() {
    document.getElementById('cfgAuthor').value = state.meta.author || '';
    document.getElementById('cfgTeamCode').value = state.meta.team_code || '';
    document.getElementById('cfgWebappUrl').value = state.meta.webapp_url_override || CONFIG.WEBAPP_URL || '';
    document.getElementById('cfgStatusInfo').textContent =
      `앱 버전: ${CONFIG.APP_VERSION} · 기기 ID: ${state.meta.device_id.slice(0, 8)} · 대기열: ${state.outbox.length}건`;
    document.getElementById('settingsModal').classList.remove('hidden');
  }

  function closeSettingsModal() {
    document.getElementById('settingsModal').classList.add('hidden');
  }

  /* -------------------- Onboarding -------------------- */
  function showOnboarding() {
    document.getElementById('onboardingView').classList.remove('hidden');
    document.getElementById('statusBar').classList.add('hidden');
    document.getElementById('mainContainer').classList.add('hidden');
    document.getElementById('bottomNav').classList.add('hidden');
    document.getElementById('stickySaveBar').classList.add('hidden');

    const grid = document.getElementById('setupAuthorGrid');
    const names = [...(CONFIG.DEFAULT_AUTHORS || []), '기타'];
    grid.innerHTML = names.map((n) => `<button type="button" class="chip-btn" data-author="${esc(n)}">${esc(n)}</button>`).join('');
    grid.querySelectorAll('.chip-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        grid.querySelectorAll('.chip-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.selectedSetupAuthor = btn.dataset.author;
        document.getElementById('setupCustomAuthorWrap').classList.toggle('hidden', btn.dataset.author !== '기타');
      });
    });

    if (state.meta.webapp_url_override || CONFIG.WEBAPP_URL) {
      document.getElementById('setupWebappUrl').value = state.meta.webapp_url_override || CONFIG.WEBAPP_URL;
    }
  }

  function showAppShell() {
    document.getElementById('onboardingView').classList.add('hidden');
    document.getElementById('statusBar').classList.remove('hidden');
    document.getElementById('mainContainer').classList.remove('hidden');
    document.getElementById('bottomNav').classList.remove('hidden');
    renderCurrentView();
  }

  /* -------------------- Bootstrap -------------------- */
  async function init() {
    // 1. Register Service Worker for offline PWA
    if ('serviceWorker' in navigator) {
      const hadController = Boolean(navigator.serviceWorker.controller);
      let swReloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || swReloading) return;
        swReloading = true;
        if (pendingFlushes.size > 0) {
          showToast('새 버전이 준비되었습니다. 저장 후 다시 열면 반영됩니다.');
          return;
        }
        showToast('새 버전이 적용되었습니다. 잠시 후 새로고침됩니다.');
        setTimeout(() => window.location.reload(), 1200);
      });
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('[survey] SW registration failed:', err);
      });
    }

    // 2. Request persistent storage
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      navigator.storage.persist().catch(() => {});
    }

    // 3. Open IndexedDB & hydrate state
    db = await openDb();
    state.meta = Object.assign(state.meta, await loadCache('meta', {}));
    if (!state.meta.device_id) {
      state.meta.device_id = uuid();
      await saveCache('meta', state.meta);
    }

    // Support ?webapp=... query override
    const params = new URLSearchParams(location.search);
    if (params.get('webapp')) {
      state.meta.webapp_url_override = params.get('webapp').trim();
      await saveCache('meta', state.meta);
    }

    state.seed = await loadCache('seed', state.seed);
    state.bundle = await loadCache('bundle', null);
    state.local_records = await loadCache('local_records', {});
    state.seen_values = await loadCache('seen_values', {});
    state.local_photos = await loadCache('local_photos', []);
    state.local_voices = await loadCache('local_voices', []);
    state.local_segments = await loadCache('local_segments', {});
    state.local_items = await loadCache('local_items', []);
    state.field_checks = await loadCache('field_checks', {});
    state.pre_fact_checks = await loadCache('pre_fact_checks', {});
    state.outbox = await idbGetAll('outbox');

    // 4. Load seed JSONs if not yet cached (or refresh silently when online)
    if (!state.seed.places || !state.seed.places.length) {
      await loadSeeds();
    } else if (navigator.onLine) {
      loadSeeds().catch(() => {});
    }

    // Bind global UI buttons
    document.getElementById('btnSyncNow').addEventListener('click', () => syncNow(true));
    document.getElementById('btnSettings').addEventListener('click', openSettingsModal);
    document.getElementById('btnFlushSave').addEventListener('click', flushPendingSaves);

    document.getElementById('navHome').addEventListener('click', async () => {
      await flushQuietly();
      state.view = 'home';
      state.activePlaceId = null;
      history.replaceState(null, '', location.pathname + location.search);
      renderCurrentView();
    });
    document.getElementById('navAudit').addEventListener('click', async () => {
      await flushQuietly();
      state.view = 'audit';
      state.activePlaceId = null;
      renderCurrentView();
    });
    document.getElementById('navAddItem').addEventListener('click', () => openAddItemModal());

    document.getElementById('btnCloseAddItem').addEventListener('click', closeAddItemModal);
    document.getElementById('newItemType').addEventListener('change', syncNewItemTypeUI);
    document.getElementById('btnSubmitNewItem').addEventListener('click', submitNewItem);

    document.getElementById('btnCloseSettings').addEventListener('click', closeSettingsModal);
    document.getElementById('btnCfgPing').addEventListener('click', async () => {
      const res = await pingServer(document.getElementById('cfgWebappUrl').value);
      showToast(res.ok ? '연결 성공!' : `연결 실패: ${res.error || '오류'}`);
    });
    document.getElementById('btnCfgReloadSeed').addEventListener('click', async () => {
      await loadSeeds();
      showToast('시드 데이터를 새로고침했습니다.');
      renderCurrentView();
    });
    document.getElementById('btnSaveSettings').addEventListener('click', async () => {
      state.meta.author = document.getElementById('cfgAuthor').value.trim() || state.meta.author;
      state.meta.team_code = document.getElementById('cfgTeamCode').value.trim();
      const rawUrl = document.getElementById('cfgWebappUrl').value.trim();
      state.meta.webapp_url_override = rawUrl === CONFIG.WEBAPP_URL ? '' : rawUrl;
      authErrorMsg = '';
      await saveCache('meta', state.meta);
      closeSettingsModal();
      showToast('설정을 저장했습니다.');
      renderCurrentView();
      if (navigator.onLine && getActiveWebappUrl()) syncNow(false);
    });

    // Onboarding bindings
    document.getElementById('btnTestPing').addEventListener('click', async () => {
      const res = await pingServer(document.getElementById('setupWebappUrl').value);
      const out = document.getElementById('pingResult');
      out.textContent = res.ok ? '✅ 연결됨' : `❌ 실패: ${res.error || ''}`;
      out.style.color = res.ok ? '#1e8a5a' : '#c23a54';
    });

    document.getElementById('btnSaveSetup').addEventListener('click', async () => {
      const code = document.getElementById('setupTeamCode').value.trim();
      let author = state.selectedSetupAuthor;
      if (author === '기타') author = document.getElementById('setupCustomAuthor').value.trim();
      if (!code) { showToast('팀 코드를 입력해 주세요.'); return; }
      if (!author) { showToast('이름을 선택하거나 입력해 주세요.'); return; }

      state.meta.team_code = code;
      state.meta.author = author;
      const rawUrl = document.getElementById('setupWebappUrl').value.trim();
      state.meta.webapp_url_override = rawUrl && rawUrl !== CONFIG.WEBAPP_URL ? rawUrl : '';
      await saveCache('meta', state.meta);
      showAppShell();
      if (location.hash.startsWith('#place=')) {
        openPlace(location.hash.slice('#place='.length));
      }
      if (navigator.onLine && getActiveWebappUrl()) syncNow(false);
    });

    window.addEventListener('online', () => {
      renderStatusBar();
      syncNow(false);
    });
    window.addEventListener('offline', () => renderStatusBar());

    // 5. Show onboarding or main app
    if (!state.meta.team_code || !state.meta.author) {
      showOnboarding();
    } else {
      showAppShell();
      if (location.hash.startsWith('#place=')) {
        openPlace(location.hash.slice('#place='.length));
      }
      if (navigator.onLine && getActiveWebappUrl()) syncNow(false);
    }

    // 6. Auto-sync every 30s
    clearInterval(syncTimer);
    syncTimer = setInterval(() => {
      if (navigator.onLine && getActiveWebappUrl() && state.meta.team_code) {
        syncNow(false);
      }
    }, 30000);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
