/**
 * 무장애 문화활동 코스 2026 — 현장조사 저장소 (Google Apps Script 웹 앱)
 * 구글 시트에 붙여넣고 [배포 > 새 배포 > 웹 앱] 으로 배포한다.
 *  - 실행 사용자: 나 / 액세스 권한: 모든 사용자
 *
 * 처음 한 번: 편집기에서 setup() 실행 → 시트·사진 폴더 생성, 시드 데이터 불러오기.
 * 팀 공용 입력 코드: 아래 TEAM_CODE_DEFAULT 를 바꾸거나 [프로젝트 설정 > 스크립트 속성] TEAM_CODE 로 지정.
 */

const TEAM_CODE_DEFAULT = 'CHANGE_ME_BEFORE_SETUP'; // ← 배포 전에 반드시 팀 전용 코드로 바꾸기
const SEED_BASE = 'https://jungmin12313.github.io/barrier-free-2026-map/survey/seed/'; // 시드 JSON 위치

const SHEETS = {
  PLACES:   ['place_id', 'day', 'seq', 'time', 'name', 'name_ja', 'type', 'lat', 'lng', 'memo'],
  ITEMS:    ['item_id', 'section', 'label', 'type', 'unit', 'options', 'hint', 'place_types', 'leaflet_use', 'who', 'required', 'order', 'origin', 'active', 'created_by', 'created_at'],
  PRE:      ['place_id', 'json'],
  RECORDS:  ['client_id', 'place_id', 'item_id', 'value', 'note', 'author', 'device_id', 'client_ts', 'server_ts'],
  PHOTOS:   ['client_id', 'place_id', 'role', 'caption', 'file_id', 'url', 'author', 'device_id', 'client_ts', 'server_ts'],
  VOICES:   ['client_id', 'place_id', 'day', 'persona', 'text', 'author', 'device_id', 'client_ts', 'server_ts'],
  SEGMENTS: ['client_id', 'segment_id', 'group_id', 'place_id', 'group_title', 'step', 'label', 'status', 'note', 'author', 'client_ts', 'server_ts'],
  LOG:      ['server_ts', 'action', 'detail']
};

/* ---------- 설치 ---------- */
function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(SHEETS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.appendRow(SHEETS[name]);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, SHEETS[name].length).setFontWeight('bold').setBackground('#e8f2fb');
    }
  });
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('TEAM_CODE')) {
    if (TEAM_CODE_DEFAULT === 'CHANGE_ME_BEFORE_SETUP') {
      throw new Error('TEAM_CODE_DEFAULT를 팀 전용 코드로 바꾼 뒤(또는 프로젝트 설정 > 스크립트 속성 TEAM_CODE 지정 후) setup()을 다시 실행하세요.');
    }
    props.setProperty('TEAM_CODE', TEAM_CODE_DEFAULT);
  }
  if (!props.getProperty('PHOTO_FOLDER_ID')) {
    const folder = DriveApp.createFolder('무장애코스2026_현장사진');
    props.setProperty('PHOTO_FOLDER_ID', folder.getId());
  }
  loadSeed_();
  log_('setup', 'ok');
}

function loadSeed_() {
  const get = f => JSON.parse(UrlFetchApp.fetch(SEED_BASE + f, { muteHttpExceptions: false }).getContentText());
  const ss = SpreadsheetApp.getActive();
  const places = ss.getSheetByName('PLACES');
  if (places.getLastRow() === 1) {
    get('places.json').forEach(p => places.appendRow(SHEETS.PLACES.map(k => p[k] !== undefined ? p[k] : '')));
  }
  const items = ss.getSheetByName('ITEMS');
  if (items.getLastRow() === 1) {
    get('items.json').forEach(it => items.appendRow(itemRow_(it, 'seed')));
  }
  const pre = ss.getSheetByName('PRE');
  if (pre.getLastRow() === 1) {
    const obj = get('pre_research.json');
    Object.keys(obj).forEach(k => pre.appendRow([k, JSON.stringify(obj[k])]));
  }
  const seg = ss.getSheetByName('SEGMENTS');
  if (seg.getLastRow() === 1) {
    get('segments.json').forEach(s => seg.appendRow(['seed-' + s.segment_id, s.segment_id, s.group_id, s.place_id, s.group_title, s.step, s.label, s.status, s.note, 'seed', '', new Date()]));
  }
}

function itemRow_(it, by) {
  return [it.item_id, it.section || '', it.label, it.type, it.unit || '', (it.options || []).join('|'), it.hint || '',
          (it.place_types || []).join('|'), it.leaflet_use || '', it.who || '', !!it.required, it.order || 9999,
          it.origin || 'field', it.active !== false, by || '', new Date()];
}

/* ---------- 읽기: GET ?action=bundle ---------- */
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'bundle';
  if (action === 'ping') return json_({ ok: true, ts: new Date().toISOString() });
  return json_(bundle_());
}

function bundle_() {
  const rows = name => {
    const v = SpreadsheetApp.getActive().getSheetByName(name).getDataRange().getValues();
    const h = v.shift();
    return v.map(r => Object.fromEntries(h.map((k, i) => [k, r[i] instanceof Date ? r[i].toISOString() : r[i]])));
  };
  const items = rows('ITEMS').filter(i => i.active !== false && i.active !== 'FALSE').map(i => ({
    item_id: i.item_id, section: i.section, label: i.label, type: i.type, unit: i.unit,
    options: i.options ? String(i.options).split('|') : [], hint: i.hint,
    place_types: i.place_types ? String(i.place_types).split('|') : [], leaflet_use: i.leaflet_use,
    who: i.who, required: i.required === true || i.required === 'TRUE', order: Number(i.order), origin: i.origin
  })).sort((a, b) => a.order - b.order);

  // 장소×항목별 최신값(client_ts 기준) + 전체 이력 수
  const latest = {}; let recCount = 0;
  rows('RECORDS').forEach(r => {
    recCount++;
    const p = (latest[r.place_id] = latest[r.place_id] || {});
    const cur = p[r.item_id];
    if (!cur || String(r.client_ts) > String(cur.client_ts)) p[r.item_id] = { value: r.value, note: r.note, author: r.author, client_ts: r.client_ts };
  });
  const segLatest = {};
  rows('SEGMENTS').forEach(s => {
    const cur = segLatest[s.segment_id];
    if (!cur || String(s.server_ts) > String(cur.server_ts)) segLatest[s.segment_id] = s;
  });
  const pre = {};
  rows('PRE').forEach(r => { try { pre[r.place_id] = JSON.parse(r.json); } catch (err) {} });

  return {
    updated_at: new Date().toISOString(),
    places: rows('PLACES'),
    items: items,
    pre_research: pre,
    records: latest,
    record_count: recCount,
    photos: rows('PHOTOS'),
    voices: rows('VOICES'),
    segments: Object.values(segLatest).sort((a, b) => (a.group_id + a.step).localeCompare(b.group_id + b.step))
  };
}

/* ---------- 쓰기: POST (Content-Type: text/plain, 본문은 JSON) ----------
 * { code, device_id, author, ops: [ { op, client_id, data } ] }
 * op: record | photo | voice | segment | item_add | item_toggle
 * 같은 client_id 는 한 번만 저장(재전송 안전).
 */
function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad_json' }); }
  const code = PropertiesService.getScriptProperties().getProperty('TEAM_CODE') || TEAM_CODE_DEFAULT;
  if (body.code !== code) return json_({ ok: false, error: 'bad_code' });

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  const results = [];
  try {
    const ss = SpreadsheetApp.getActive();
    const seen = {};
    ['RECORDS', 'PHOTOS', 'VOICES', 'SEGMENTS'].forEach(n => {
      const sh = ss.getSheetByName(n);
      const last = sh.getLastRow();
      seen[n] = new Set(last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(r => String(r[0])) : []);
    });
    const now = new Date();
    (body.ops || []).forEach(o => {
      try {
        const d = o.data || {}, cid = String(o.client_id || '');
        const author = d.author || body.author || '', dev = body.device_id || '';
        if (o.op === 'record') {
          if (!seen.RECORDS.has(cid)) ss.getSheetByName('RECORDS').appendRow([cid, d.place_id, d.item_id, valueOut_(d.value), d.note || '', author, dev, d.client_ts || '', now]);
          results.push({ client_id: cid, ok: true });
        } else if (o.op === 'photo') {
          if (!seen.PHOTOS.has(cid)) {
            const folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('PHOTO_FOLDER_ID'));
            const blob = Utilities.newBlob(Utilities.base64Decode(d.base64), 'image/jpeg', `${d.place_id}_${d.role}_${cid}.jpg`);
            const f = folder.createFile(blob);
            f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
            const url = 'https://drive.google.com/thumbnail?id=' + f.getId() + '&sz=w1600';
            ss.getSheetByName('PHOTOS').appendRow([cid, d.place_id, d.role || 'etc', d.caption || '', f.getId(), url, author, dev, d.client_ts || '', now]);
            results.push({ client_id: cid, ok: true, url: url });
          } else results.push({ client_id: cid, ok: true, dup: true });
        } else if (o.op === 'voice') {
          if (!seen.VOICES.has(cid)) ss.getSheetByName('VOICES').appendRow([cid, d.place_id || '', d.day || '', d.persona, d.text, author, dev, d.client_ts || '', now]);
          results.push({ client_id: cid, ok: true });
        } else if (o.op === 'segment') {
          if (!seen.SEGMENTS.has(cid)) ss.getSheetByName('SEGMENTS').appendRow([cid, d.segment_id, d.group_id, d.place_id, d.group_title || '', d.step, d.label, d.status, d.note || '', author, d.client_ts || '', now]);
          results.push({ client_id: cid, ok: true });
        } else if (o.op === 'item_add') {
          const sh = ss.getSheetByName('ITEMS');
          const ids = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(r => String(r[0])) : [];
          if (ids.indexOf(d.item_id) < 0) sh.appendRow(itemRow_(Object.assign({ origin: 'field', order: 9000 }, d), author));
          results.push({ client_id: cid, ok: true });
        } else if (o.op === 'item_toggle') {
          const sh = ss.getSheetByName('ITEMS');
          const v = sh.getDataRange().getValues();
          for (let i = 1; i < v.length; i++) if (v[i][0] === d.item_id) sh.getRange(i + 1, 14).setValue(!!d.active);
          results.push({ client_id: cid, ok: true });
        } else results.push({ client_id: cid, ok: false, error: 'unknown_op' });
      } catch (err) {
        results.push({ client_id: o.client_id, ok: false, error: String(err) });
      }
    });
    log_('post', `${(body.ops || []).length} ops by ${body.author || ''}`);
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true, results: results, server_ts: new Date().toISOString() });
}

function valueOut_(v) { return Array.isArray(v) ? v.join('|') : (v === null || v === undefined ? '' : v); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function log_(a, d) { try { SpreadsheetApp.getActive().getSheetByName('LOG').appendRow([new Date(), a, d]); } catch (e) {} }
