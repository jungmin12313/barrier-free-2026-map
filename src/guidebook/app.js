/* eslint-disable no-console */
(() => {
  'use strict';

  const CONFIG = window.BF2026_CONFIG || { WEBAPP_URL: '', HOST_ORG_NAME: '장애인재활협회', TEAM_NAME: '모두의 내일' };
  const QR_TARGET_URL = 'https://jungmin12313.github.io/barrier-free-2026-map/guidebook/?view=read';
  const BUNDLE_CACHE_KEY = 'bf2026_guidebook_last_bundle';

  const D = {
    1: { col: '#d9730d', bg: '#fdf1e4' },
    2: { col: '#1f7fd1', bg: '#e8f2fb' },
    3: { col: '#1e8a5a', bg: '#e7f5ee' }
  };

  const IKEY = [
    ['step_free', 'step', '단차 없는 입구'],
    ['elevator', 'ev', '엘리베이터'],
    ['toilet', 'wc', '다목적 화장실'],
    ['tactile', 'tactile', '점자블록'],
    ['rental', 'rent', '휠체어 대여'],
    ['discount', 'disc', '장애인 할인']
  ];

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
    yes: ['○', '#1e8a5a'],
    partial: ['△', '#d9730d'],
    no: ['✕', '#c23a54'],
    unknown: ['?', '#64748b']
  };

  const BLUE = '#1f7fd1';
  const ORANGE = '#f08a00';
  const RED = '#d23c2a';
  const FERRY = '#24427a';

  /* -------------------- Utilities -------------------- */
  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function ic(k, s = 4.4, col = null) {
    const c = col || ICOL[k] || '#64748b';
    return `<svg viewBox="0 0 24 24" style="width:${s}mm;height:${s}mm;display:inline-block;vertical-align:middle;flex:none"><rect width="24" height="24" rx="3.8" fill="${c}"/>${GLY[k] || ''}</svg>`;
  }

  function slopePct(deg) {
    return Math.tan((deg * Math.PI) / 180) * 100;
  }

  function slopeTier(deg) {
    const pct = slopePct(deg);
    if (pct < 5) return { pct, cls: 'slope-ok', label: '완만' };
    if (pct <= 8.3) return { pct, cls: 'slope-warn', label: '동반권장' };
    return { pct, cls: 'slope-bad', label: '가파름' };
  }

  function formatDateStamp(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} 조사`;
  }

  function brailleBand(w = 58) {
    let seed = 5;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const out = [];
    let x = 0;
    while (x < w - 3) {
      for (let col = 0; col < 2; col++) {
        for (let row = 0; row < 3; row++) {
          if (rnd() < 0.5) out.push(`<circle cx="${(x + col * 1.5 + 0.8).toFixed(2)}" cy="${(row * 1.5 + 1).toFixed(2)}" r="0.45"/>`);
        }
      }
      x += 3.6;
    }
    return `<svg viewBox="0 0 ${w} 5" style="width:${w}mm;height:5mm;display:block"><g fill="#1d2026" opacity="0.58">${out.join('')}</g></svg>`;
  }

  /* -------------------- Compact Pure-JS QR Matrix Encoder (Byte Mode, ECC L) -------------------- */
  // Supports versions 1..6 (up to 134 bytes).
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

    // Bit buffer (byte mode 0100 + 8-bit length + data + terminator)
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

    // Split into blocks & compute ECC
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

    // Alignment patterns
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

    // Timing patterns
    for (let i = 8; i < n - 8; i++) {
      setMod(6, i, i % 2 === 0, true);
      setMod(i, 6, i % 2 === 0, true);
    }
    setMod(n - 8, 8, true, true);

    // Reserve format info cells
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) setMod(8, i, 0, true);
      if (!isFunc[i][8]) setMod(i, 8, 0, true);
    }
    for (let i = 0; i < 8; i++) {
      setMod(8, n - 1 - i, 0, true);
      setMod(n - 1 - i, 8, 0, true);
    }

    // Place data bits (mask 0: (r + c) % 2 === 0)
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

    // Format info: ECC Level L = 01, Mask 0 = 000 -> 01000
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

  function qrSVG(url, sizeMM = 22) {
    const mat = encodeQR(url);
    const n = mat.length;
    const quiet = 2;
    const total = n + quiet * 2;
    let rects = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c] === 1) {
          rects += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`;
        }
      }
    }
    return `<svg viewBox="0 0 ${total} ${total}" style="width:${sizeMM}mm;height:${sizeMM}mm;display:block;margin:0 auto" role="img" aria-label="큰 글씨·음성 안내 페이지 QR 코드"><rect width="${total}" height="${total}" fill="#fff"/><g fill="#1d2026">${rects}</g></svg>`;
  }

  /* -------------------- SVG Maps (B&W-Safe Color + Line Style) -------------------- */
  function mapPin(x, y, n, color, r = 3.2, fs = 3.6) {
    return `<g><circle cx="${x}" cy="${y}" r="${r + 0.8}" fill="#fff"/><circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/><text x="${x}" y="${y + fs * 0.36}" font-size="${fs}" font-weight="900" fill="#fff" text-anchor="middle">${n}</text></g>`;
  }

  function crossMark(x, y, s = 1.6, col = RED) {
    return `<g stroke="${col}" stroke-width="0.7" stroke-linecap="round"><line x1="${x - s}" y1="${y - s}" x2="${x + s}" y2="${y + s}"/><line x1="${x - s}" y1="${y + s}" x2="${x + s}" y2="${y - s}"/></g>`;
  }

  function legendLineHTML() {
    return `
      <div class="legend-line">
        <span><svg width="8mm" height="3mm" viewBox="0 0 24 8"><line x1="1" y1="4" x2="23" y2="4" stroke="${BLUE}" stroke-width="3" stroke-linecap="round"/></svg>휠체어 가능</span>
        <span><svg width="8mm" height="3mm" viewBox="0 0 24 8"><line x1="1" y1="4" x2="23" y2="4" stroke="${ORANGE}" stroke-width="3" stroke-dasharray="5 3"/></svg>동반 권장</span>
        <span><svg width="9mm" height="3mm" viewBox="0 0 28 8"><line x1="1" y1="4" x2="27" y2="4" stroke="${RED}" stroke-width="2.6" stroke-dasharray="2 2.5"/><g stroke="${RED}" stroke-width="2"><line x1="11" y1="1.5" x2="17" y2="6.5"/><line x1="11" y1="6.5" x2="17" y2="1.5"/></g></svg>통행 어려움</span>
      </div>
    `;
  }

  function ferryMapSVG(w, h, col) {
    const g = [
      `<rect width="${w}" height="${h}" fill="#cfe6f0"/>`,
      `<path d="M0,0 H${w * 0.52} C${w * 0.50},${h * 0.28} ${w * 0.42},${h * 0.46} ${w * 0.30},${h * 0.62} C${w * 0.22},${h * 0.74} ${w * 0.12},${h * 0.70} 0,${h * 0.76}Z" fill="#f3eedf" stroke="#9cc3d3" stroke-width="0.6"/>`,
      `<path d="M${w},${h * 0.46} C${w * 0.86},${h * 0.50} ${w * 0.80},${h * 0.62} ${w * 0.74},${h * 0.74} C${w * 0.70},${h * 0.84} ${w * 0.66},${h * 0.92} ${w * 0.62},${h} H${w}Z" fill="#f3eedf" stroke="#9cc3d3" stroke-width="0.6"/>`,
      `<text x="${w * 0.12}" y="${h * 0.18}" font-size="3.4" font-weight="900" fill="#706957" letter-spacing="0.6">대한민국</text>`,
      `<text x="${w * 0.80}" y="${h * 0.96}" font-size="3.4" font-weight="900" fill="#706957" letter-spacing="0.6">일본</text>`,
      `<path d="M${w * 0.16},${h * 0.30} Q${w * 0.24},${h * 0.40} ${w * 0.33},${h * 0.56}" fill="none" stroke="${col}" stroke-width="1.5" stroke-linecap="round"/>`,
      `<path d="M${w * 0.33},${h * 0.58} Q${w * 0.55},${h * 0.70} ${w * 0.76},${h * 0.70}" fill="none" stroke="${FERRY}" stroke-width="1.2" stroke-dasharray="2.4 1.5"/>`,
      `<text x="${w * 0.56}" y="${h * 0.59}" font-size="3" font-weight="800" fill="${FERRY}" text-anchor="middle">관부페리 · 밤새 약 12시간</text>`,
      `<text x="${w * 0.14}" y="${h * 0.45}" font-size="2.8" fill="${col}" font-weight="800">차량/KTX</text>`
    ];
    [
      [0.16, 0.30, 1, '광주', -10],
      [0.33, 0.57, 2, '부산항', -13],
      [0.76, 0.70, null, '시모노세키항', 2]
    ].forEach(([x, y, n, lab, dx]) => {
      g.push(`<circle cx="${w * x}" cy="${h * y}" r="1.4" fill="#fff" stroke="#3a3f4a" stroke-width="0.5"/>`);
      if (n) g.push(mapPin(w * x + 3.6, h * y - 3.6, n, col, 2.8, 3.2));
      g.push(`<text x="${w * x + dx}" y="${h * y + 5}" font-size="3.1" font-weight="900" fill="#1d2026">${lab}</text>`);
    });
    g.push(`<g transform="translate(${w * 0.55},${h * 0.74}) scale(0.95)"><path d="M-6,0 h12 l-2,2.6 h-8z" fill="#fff" stroke="${FERRY}" stroke-width="0.4"/><rect x="-3" y="-2.4" width="6" height="2.4" fill="#fff" stroke="${FERRY}" stroke-width="0.4"/></g>`);
    return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:${h}mm;display:block" aria-label="DAY 1 광주-부산-시모노세키 이동 개념도">${g.join('')}</svg>`;
  }

  function kanmonMapSVG(w, h, accent) {
    const HONSHU = [[130.890,33.9405],[130.900,33.9430],[130.912,33.9452],[130.918,33.9462],[130.9245,33.9472],[130.930,33.9486],[130.9345,33.9520],[130.9395,33.9541],[130.944,33.9556],[130.952,33.9583],[130.958,33.9603],[130.965,33.9625],[130.975,33.9660],[130.990,33.9690]];
    const KYUSHU = [[130.990,33.9615],[130.975,33.9560],[130.968,33.9518],[130.9645,33.9488],[130.962,33.9468],[130.958,33.9464],[130.955,33.9440],[130.950,33.9380],[130.940,33.9310],[130.930,33.9262],[130.920,33.9215],[130.890,33.9130]];
    const PTS = {
      P04: [33.9478, 130.9245], STA: [33.9497, 130.9221], P09: [33.9500, 130.9289], P05: [33.9557, 130.9381],
      P07: [33.9556, 130.9419], MOJI_PIER: [33.9446, 130.9614], MOJI_STA: [33.9413, 130.9614], CUSTOMS: [33.9447, 130.9632]
    };
    const spanLng = 0.062;
    const spanLat = spanLng * (h / w) * 0.829;
    const clat = 33.9495;
    const clng = 130.9435;
    const P = (lat, lng) => [((lng - (clng - spanLng / 2)) / spanLng) * w, (((clat + spanLat / 2) - lat) / spanLat) * h];
    const poly = (pts) => pts.map(([ln, la]) => { const [x, y] = P(la, ln); return `${x.toFixed(2)},${y.toFixed(2)}`; }).join(' ');
    const pathD = (pts, smooth = true) => {
      const xy = pts.map(([la, ln]) => P(la, ln));
      if (!smooth || xy.length < 3) return 'M' + xy.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' L');
      let d = `M${xy[0][0].toFixed(2)},${xy[0][1].toFixed(2)}`;
      for (let i = 1; i < xy.length - 1; i++) {
        const mx = (xy[i][0] + xy[i + 1][0]) / 2;
        const my = (xy[i][1] + xy[i + 1][1]) / 2;
        d += ` Q${xy[i][0].toFixed(2)},${xy[i][1].toFixed(2)} ${mx.toFixed(2)},${my.toFixed(2)}`;
      }
      const last = xy[xy.length - 1];
      return `${d} L${last[0].toFixed(2)},${last[1].toFixed(2)}`;
    };

    const g = [`<rect width="${w}" height="${h}" fill="#bfe0ec"/>`];
    const north = [[130.88, 33.99], [131.0, 33.99], [131.0, HONSHU[HONSHU.length - 1][1]], ...HONSHU.slice().reverse(), [130.88, HONSHU[0][1]]];
    const south = [[131.0, 33.90], [130.88, 33.90], [130.88, KYUSHU[KYUSHU.length - 1][1]], ...KYUSHU.slice().reverse(), [131.0, KYUSHU[0][1]]];
    g.push(`<polygon points="${poly(north)}" fill="#f3eedf" stroke="#9cc3d3" stroke-width="0.8"/>`);
    g.push(`<polygon points="${poly(south)}" fill="#f3eedf" stroke="#9cc3d3" stroke-width="0.8"/>`);

    // B&W-safe accessible routes: solid blue, dashed orange, dotted red + X
    const rBlue1 = [PTS.P04, [33.9489, 130.9262], [33.9503, 130.9300], [33.9532, 130.9342], [33.9553, 130.9368], PTS.P05];
    const rBlue2 = [PTS.P05, [33.9556, 130.9395], PTS.P07];
    const rBlue3 = [PTS.STA, PTS.P09];
    const rOrange = [PTS.MOJI_PIER, [33.9443, 130.9622], PTS.CUSTOMS, [33.9436, 130.9640], [33.9425, 130.9628], PTS.MOJI_STA];
    const rRed = [[33.9450, 130.9600], [33.9462, 130.9584]];

    [rBlue1, rBlue2, rBlue3].forEach((pts) => {
      const d = pathD(pts);
      g.push(`<path d="${d}" fill="none" stroke="#fff" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${BLUE}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`);
    });
    const dO = pathD(rOrange);
    g.push(`<path d="${dO}" fill="none" stroke="#fff" stroke-width="2.9" stroke-linecap="round"/><path d="${dO}" fill="none" stroke="${ORANGE}" stroke-width="1.7" stroke-dasharray="3.2 1.6"/>`);
    const dR = pathD(rRed, false);
    g.push(`<path d="${dR}" fill="none" stroke="#fff" stroke-width="3"/><path d="${dR}" fill="none" stroke="${RED}" stroke-width="1.8" stroke-dasharray="1.2 1.2"/>`);
    const [rx, ry] = P(33.9456, 130.9592);
    g.push(crossMark(rx, ry, 1.5, RED));

    // Ferry dashed line
    const f1 = [PTS.P07, [33.9515, 130.9500], PTS.MOJI_PIER];
    g.push(`<path d="${pathD(f1)}" fill="none" stroke="${FERRY}" stroke-width="1.1" stroke-dasharray="2.4 1.6"/>`);

    // Stations & labels
    const lab = (la, ln, t, fs = 3.2, col = '#6b6656', wt = 800, italic = false) => {
      const [x, y] = P(la, ln);
      return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${fs}" font-weight="${wt}" fill="${col}" text-anchor="middle" ${italic ? 'font-style="italic"' : ''}>${t}</text>`;
    };
    g.push(lab(33.9612, 130.9235, '혼슈 · 시모노세키', 3.9, '#8b8572', 900));
    g.push(lab(33.9345, 130.9585, '규슈 · 모지', 3.9, '#8b8572', 900));
    g.push(lab(33.9438, 130.9465, '간몬 해협 関門海峡', 3.2, '#4e8199', 700, true));
    g.push(lab(33.9506, 130.9540, '연락선 약 5분', 2.6, FERRY, 800));
    g.push(lab(33.9396, 130.9288, '관부페리 (부산⇄시모노세키)', 2.4, FERRY, 700));
    g.push(lab(33.9482, 130.9570, '블루윙 모지', 2.2, RED, 800));

    // WC badges
    [[33.9566, 130.9372], [33.9506, 130.9300], [33.9438, 130.9618], [33.9482, 130.9236]].forEach(([la, ln]) => {
      const [x, y] = P(la, ln);
      g.push(`<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><rect x="-2" y="-2" width="4" height="4" rx="0.6" fill="#1f7fd1"/><text x="0" y="1.1" font-size="2.4" font-weight="900" fill="#fff" text-anchor="middle">WC</text></g>`);
    });

    // Numbered pins matching DAY 2 spot order
    const pins = [['P04', 1, -6, -6], ['P05', 2, -2, -7], ['P07', 3, 6, -3], ['MOJI_PIER', 4, -7, 3], ['P09', 5, 2, -9]];
    pins.forEach(([k, n, dx, dy]) => {
      const [x, y] = P(...PTS[k]);
      g.push(`<line x1="${x}" y1="${y}" x2="${x + dx}" y2="${y + dy}" stroke="#1a1d24" stroke-width="0.35"/>${mapPin(x + dx, y + dy, n, accent, 3.1, 3.5)}`);
    });

    return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:${h}mm;display:block" aria-label="DAY 2 간몬해협 무장애 동선 지도">${g.join('')}</svg>`;
  }

  function kokuraDay3SVG(w, h, col) {
    const g = [
      `<rect width="${w}" height="${h}" fill="#f3eedf"/>`,
      `<path d="M${w * 0.27},0 C${w * 0.34},${h * 0.3} ${w * 0.24},${h * 0.6} ${w * 0.31},${h}" fill="none" stroke="#bfe0ec" stroke-width="${w * 0.06}"/>`,
      `<text x="${w * 0.24}" y="${h * 0.94}" font-size="2.8" fill="#4e8199" font-style="italic" text-anchor="middle">무라사키강</text>`,
      `<g transform="translate(${w * 0.16},${h * 0.58})"><rect x="-6" y="-3" width="12" height="4" fill="#fff" stroke="#3a3f4a" stroke-width="0.4"/><path d="M-7,-3 L0,-7 L7,-3Z" fill="#3a3f4a"/><rect x="-3" y="-11" width="6" height="4" fill="#fff" stroke="#3a3f4a" stroke-width="0.4"/><path d="M-4.4,-11 L0,-14 L4.4,-11Z" fill="#3a3f4a"/></g>`,
      `<text x="${w * 0.16}" y="${h * 0.58 + 6}" font-size="3" font-weight="900" text-anchor="middle">고쿠라성</text>`,
      `<rect x="${w * 0.36}" y="${h * 0.52}" width="${w * 0.13}" height="${h * 0.16}" fill="#d9cfe6" stroke="#7a68a0" stroke-width="0.4"/><text x="${w * 0.425}" y="${h * 0.74}" font-size="3" font-weight="900" text-anchor="middle">리버워크</text>`,
      `<rect x="${w * 0.58}" y="${h * 0.10}" width="${w * 0.30}" height="${h * 0.12}" rx="1.2" fill="#fff" stroke="#3a3f4a" stroke-width="0.4"/><text x="${w * 0.73}" y="${h * 0.18}" font-size="3.1" font-weight="900" text-anchor="middle">JR 고쿠라역</text>`,
      `<path d="M0,${h * 0.16} H${w * 0.58} M${w * 0.88},${h * 0.16} H${w}" stroke="#3a3f4a" stroke-width="1" stroke-dasharray="2 1"/>`,
      `<rect x="${w * 0.66}" y="${h * 0.40}" width="${w * 0.12}" height="${h * 0.10}" fill="#ece7da" stroke="#8a826c" stroke-width="0.3"/><text x="${w * 0.72}" y="${h * 0.56}" font-size="2.8" text-anchor="middle" fill="#3a3f4a">숙소</text>`,
      // Solid blue route
      `<path d="M${w * 0.70},${h * 0.40} L${w * 0.70},${h * 0.30} L${w * 0.40},${h * 0.34} L${w * 0.20},${h * 0.44}" fill="none" stroke="#fff" stroke-width="2.7"/><path d="M${w * 0.70},${h * 0.40} L${w * 0.70},${h * 0.30} L${w * 0.40},${h * 0.34} L${w * 0.20},${h * 0.44}" fill="none" stroke="${BLUE}" stroke-width="1.6" stroke-linejoin="round"/>`,
      // Dashed orange route (companion recommended slope)
      `<path d="M${w * 0.20},${h * 0.50} L${w * 0.36},${h * 0.58}" fill="none" stroke="${ORANGE}" stroke-width="1.6" stroke-dasharray="3.2 1.6"/>`,
      // Solid blue return
      `<path d="M${w * 0.49},${h * 0.56} L${w * 0.62},${h * 0.36} L${w * 0.70},${h * 0.22}" fill="none" stroke="${BLUE}" stroke-width="1.6" stroke-linejoin="round"/>`,
      `<text x="${w * 0.26}" y="${h * 0.57}" font-size="2.5" fill="${ORANGE}" font-weight="800" transform="rotate(24 ${w * 0.26} ${h * 0.57})">경사 구간</text>`,
      mapPin(w * 0.16 + 5, h * 0.58 - 14, 1, col, 2.8, 3.2),
      mapPin(w * 0.425 + 6, h * 0.52 - 3, 2, col, 2.8, 3.2),
      mapPin(w * 0.88 + 3, h * 0.10 + 2, 3, col, 2.8, 3.2),
      `<text x="${w * 0.97}" y="${h * 0.94}" font-size="2.6" text-anchor="end" fill="#475569">고쿠라역 → 시모노세키역 JR 약 15분</text>`
    ];
    return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:${h}mm;display:block" aria-label="DAY 3 고쿠라 무장애 동선 지도">${g.join('')}</svg>`;
  }

  function slopeDiagramSVG() {
    return `
      <svg viewBox="0 0 124 34" style="width:100%;height:auto;display:block" aria-label="경사 3단계 도해: 5% 미만 완만, 5~8.3% 보호자 권장, 8.3% 초과 가파름">
        <line x1="4" y1="26" x2="76" y2="26" stroke="#1d2026" stroke-width="0.6"/>
        <!-- < 5% (green, solid) -->
        <polygon points="4,26 74,21.8 74,26" fill="#d9f2e6" stroke="#1e8a5a" stroke-width="0.7"/>
        <text x="77" y="25.2" font-size="3.6" font-weight="800" fill="#1e8a5a">&lt;5% (2.9°↓) 완만</text>
        <!-- 5 ~ 8.3% (orange, dashed) -->
        <line x1="4" y1="26" x2="74" y2="17.2" stroke="#d9730d" stroke-width="0.85" stroke-dasharray="2.6 1.4"/>
        <text x="77" y="18.2" font-size="3.6" font-weight="800" fill="#d9730d">5~8.3% 동반 권장</text>
        <!-- > 8.3% (red, dotted + X) -->
        <line x1="4" y1="26" x2="74" y2="10.2" stroke="#c23a54" stroke-width="0.95" stroke-dasharray="1.1 1.3"/>
        <text x="77" y="11" font-size="3.6" font-weight="800" fill="#c23a54">&gt;8.3% (1/12↑) 가파름</text>
        <text x="39" y="31.5" font-size="3.2" fill="#475569" text-anchor="middle">수평 10m 기준 높이: 5% = 50cm · 8.3% = 83cm</text>
      </svg>
    `;
  }

  /* -------------------- Data Loading (snapshot -> bundle -> seed + local IDB) -------------------- */
  async function readLocalSurveyIndexedDB() {
    if (!('indexedDB' in window)) return null;
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open('bf2026_survey_db');
        req.onerror = () => resolve(null);
        req.onupgradeneeded = (ev) => {
          // Do not create an empty database if /survey/ hasn't been used yet
          ev.target.transaction.abort();
        };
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
      places,
      items,
      pre_research: preResearch,
      segments,
      ja_cards: jaCards,
      records: {},
      photos: [],
      voices: []
    };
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
      try {
        const sep = webappUrl.includes('?') ? '&' : '?';
        const res = await fetch(`${webappUrl}${sep}action=bundle`, { redirect: 'follow' });
        if (res.ok) {
          const remote = await res.json();
          if (remote && Array.isArray(remote.places)) {
            const merged = mergeLocalIntoBundle(Object.assign({}, seed, remote), local);
            try { localStorage.setItem(BUNDLE_CACHE_KEY, JSON.stringify(merged)); } catch (_e) {}
            return { bundle: merged, sourceLabel: '실시간 시트 연동' };
          }
        }
      } catch (_err) {
        // Fallback to cache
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

  /* -------------------- Field Binding Helpers (Spec 6-2) -------------------- */
  function getVal(bundle, pid, iid) {
    const rec = bundle.records && bundle.records[pid] && bundle.records[pid][iid];
    if (!rec || rec.value === '' || rec.value === null || rec.value === undefined) return '';
    return rec.value;
  }

  function resolveIconStatus(bundle, pid, key) {
    // 1. Explicit field icon record
    const explicit = String(getVal(bundle, pid, `icon_${key}`) || '').trim();
    if (['yes', 'partial', 'no', 'unknown'].includes(explicit)) return explicit;

    // 2. Derived from measured fields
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

    // 3. Pre-research fallback
    const pre = bundle.pre_research && bundle.pre_research[pid];
    if (pre && pre.icons && pre.icons[key]) return pre.icons[key];
    return 'unknown';
  }

  function getOneLineFact(bundle, p) {
    const rec = getVal(bundle, p.place_id, 'one_line');
    if (rec) return String(rec);
    const pre = bundle.pre_research && bundle.pre_research[p.place_id];
    if (pre && Array.isArray(pre.facts) && pre.facts.length && pre.facts[0].text) {
      return pre.facts[0].text;
    }
    return p.memo || '현장 확인 예정';
  }

  function getCoverPhotoUrl(bundle, pid) {
    const list = (bundle.photos || []).filter((ph) => ph.place_id === pid && ph.role === 'cover');
    if (!list.length) return '';
    list.sort((a, b) => String(b.client_ts || '').localeCompare(String(a.client_ts || '')));
    return list[0].dataUrl || list[0].url || '';
  }

  function getSurveyDateStamp(bundle, pid) {
    const recMap = bundle.records && bundle.records[pid];
    if (!recMap) return '';
    const dates = Object.values(recMap).map((r) => r && r.client_ts).filter(Boolean).sort();
    return dates.length ? formatDateStamp(dates[0]) : '';
  }

  function getSegments(bundle, pid) {
    return (bundle.segments || [])
      .filter((s) => s.place_id === pid)
      .sort((a, b) => Number(a.step) - Number(b.step));
  }

  function renderIconRow(bundle, pid, sizeMM = 4.0) {
    return `<span style="display:inline-flex;gap:0.6mm;align-items:center">${IKEY.map(([k, g, label]) => {
      const st = resolveIconStatus(bundle, pid, k);
      if (st === 'yes') return `<span title="${label}: 있음">${ic(g, sizeMM)}</span>`;
      if (st === 'partial') return `<span title="${label}: 일부" style="position:relative;display:inline-block;line-height:0">${ic(g, sizeMM)}<b style="position:absolute;right:-0.7mm;top:-1mm;font-size:4.8pt;background:#fff;border-radius:50%;line-height:1;padding:0.15mm;color:#d9730d">△</b></span>`;
      return `<span title="${label}: 없음/미확인">${ic(g, sizeMM, '#cfd5de')}</span>`;
    }).join('')}</span>`;
  }

  function renderStopRow(bundle, p, num, col, pwMM = 24, phMM = 17) {
    const isMini = p.type === 'FOOD' || p.type === 'TRANSIT';
    const segs = getSegments(bundle, p.place_id);
    const segHtml = segs.length ? `
      <div class="seg-strip">
        ${segs.map((s) => {
          const cls = s.status === '○' ? 'seg-ok' : (s.status === '△' ? 'seg-partial' : (s.status === '✕' ? 'seg-no' : 'seg-unknown'));
          return `<div class="seg-pill"><span>${esc(s.label)}</span><b class="${cls}">${esc(s.status || '?')}</b></div>`;
        }).join('')}
      </div>
    ` : '';

    if (isMini) {
      return `
        <div class="stop-mini" id="${esc(p.place_id)}">
          <span class="stop-time">${esc((p.time || '').split('~')[0])}</span>
          <div style="font-size:7.2pt;line-height:1.25;"><strong>${esc(p.name)}</strong> <span style="color:#475569;">— ${esc(getOneLineFact(bundle, p))}</span></div>
          ${segHtml}
        </div>
      `;
    }

    const coverUrl = getCoverPhotoUrl(bundle, p.place_id);
    const stamp = getSurveyDateStamp(bundle, p.place_id);
    const step = getVal(bundle, p.place_id, 'entry_step_cm');
    const slope = getVal(bundle, p.place_id, 'max_slope_deg');
    const door = getVal(bundle, p.place_id, 'entry_door_width_cm');
    const evDoor = getVal(bundle, p.place_id, 'elevator_door_cm');
    const evSize = getVal(bundle, p.place_id, 'elevator_size');
    const wcDoor = getVal(bundle, p.place_id, 'toilet_door_width_cm');

    const slopeInfo = slope !== '' && Number.isFinite(Number(slope)) ? slopeTier(Number(slope)) : null;
    const subParts = [];
    if (evSize) subParts.push(`EV ${evSize}cm`);
    if (evDoor) subParts.push(`EV문폭 ${evDoor}cm`);
    if (wcDoor) subParts.push(`화장실문폭 ${wcDoor}cm`);

    return `
      <div class="stop-row" id="${esc(p.place_id)}" style="--pw:${pwMM}mm;--ph:${phMM}mm">
        <div class="stop-time-col">
          <span class="stop-time">${esc((p.time || '').split('~')[0])}</span>
          <span class="stop-num" style="background:${col}">${num}</span>
        </div>
        <div class="photo-frame">
          ${coverUrl
            ? `<img src="${esc(coverUrl)}" alt="${esc(p.name)} 대표 사진" />`
            : `<div class="photo-placeholder">📷<br>${esc(p.name.replace(/ \(.*\)/, '').slice(0, 8))}</div>`}
        </div>
        <div class="stop-body">
          <div class="stop-title-row">
            <div class="stop-name-wrap">
              <strong class="stop-name">${esc(p.name)}</strong>
              ${p.name_ja ? `<span class="ja stop-ja">${esc(p.name_ja)}</span>` : ''}
            </div>
            <span class="date-stamp ${stamp ? 'verified' : ''}">${stamp || '사전조사'}</span>
          </div>
          <div class="stop-fact">${esc(getOneLineFact(bundle, p))}</div>
          <div class="stop-chips">
            ${renderIconRow(bundle, p.place_id, 3.9)}
            <span class="meas-chip ${step !== '' ? 'has-val' : ''}">단차 ${step !== '' ? `${esc(step)}cm` : '—'}</span>
            <span class="meas-chip ${slopeInfo ? slopeInfo.cls : ''}">경사 ${slopeInfo ? `${esc(slope)}°(${slopeInfo.pct.toFixed(1)}%)` : '—'}</span>
            <span class="meas-chip ${door !== '' ? 'has-val' : ''}">문폭 ${door !== '' ? `${esc(door)}cm` : '—'}</span>
          </div>
          ${subParts.length ? `<div class="sub-specs">${esc(subParts.join(' · '))}</div>` : ''}
        </div>
        ${segHtml}
      </div>
    `;
  }

  function renderVoicesBox(bundle, day) {
    const { col, bg } = D[day];
    const dayVoices = (bundle.voices || [])
      .filter((v) => Number(v.day) === Number(day))
      .sort((a, b) => {
        const pa = a.pick ? 1 : 0;
        const pb = b.pick ? 1 : 0;
        if (pa !== pb) return pb - pa;
        return String(b.client_ts || '').localeCompare(String(a.client_ts || ''));
      });
    const wc = dayVoices.find((v) => v.persona === 'wheelchair');
    const vi = dayVoices.find((v) => v.persona === 'visual');

    const cell = (v, label) => v
      ? `<div class="voice-cell">“${esc(v.text)}”<div class="voice-who">${label}</div></div>`
      : `<div class="voice-cell empty">현장 인터뷰 기록 예정<div class="voice-who">${label}</div></div>`;

    return `
      <div class="voices-box" style="background:${bg}">
        <b style="font-size:8.4pt;color:${col}">함께 다녀온 사람들의 한마디</b>
        <div class="voices-grid">
          ${cell(wc, '휠체어 이용 참가자')}
          ${cell(vi, '시각장애 참가자')}
        </div>
      </div>
    `;
  }

  function dayHeadHTML(day, date, title, route, stats) {
    const { col } = D[day];
    return `
      <div class="day-head" style="border-bottom:0.8mm solid ${col}">
        <div class="day-badge" style="background:${col}"><span>DAY</span><strong>${day}</strong></div>
        <div class="day-head-meta">
          <div class="day-date" style="color:${col}">${date}</div>
          <div class="day-title">${title}</div>
          <div class="day-route">${route}</div>
        </div>
        <div class="day-stats">
          ${stats.map(([lbl, val, unit]) => `<div class="day-stat"><strong style="color:${col}">${esc(val)}<span style="font-size:7pt">${esc(unit)}</span></strong><span>${esc(lbl)}</span></div>`).join('')}
        </div>
      </div>
    `;
  }

  /* -------------------- Render A3 Double-Sided Roll-Fold Leaflet -------------------- */
  function renderLeaflet(bundle, bleed, sourceLabel) {
    const places = (bundle.places || []).slice().sort((a, b) => (Number(a.day) - Number(b.day)) || (Number(a.seq) - Number(b.seq)));
    const day1 = places.filter((p) => Number(p.day) === 1);
    const day2 = places.filter((p) => Number(p.day) === 2);
    const day3 = places.filter((p) => Number(p.day) === 3);
    const day4 = places.filter((p) => Number(p.day) === 4);

    // Compute dynamic KPIs (no fabricated numbers!)
    const spotPlaces = places.filter((p) => p.type !== 'FOOD' && p.type !== 'TRANSIT');
    const measuredPlaces = places.filter((p) => {
      const r = bundle.records && bundle.records[p.place_id];
      return r && Object.keys(r).some((k) => r[k] && r[k].value !== '' && r[k].value !== null && r[k].value !== undefined);
    });
    const allSlopes = places
      .map((p) => Number(getVal(bundle, p.place_id, 'max_slope_deg')))
      .filter((n) => Number.isFinite(n) && n > 0);
    const maxSlopeVal = allSlopes.length ? `${Math.max(...allSlopes)}` : '—';
    const maxSlopeUnit = allSlopes.length ? `°` : '';

    const dayMaxSlope = (list) => {
      const vals = list.map((p) => Number(getVal(bundle, p.place_id, 'max_slope_deg'))).filter((n) => Number.isFinite(n) && n > 0);
      return vals.length ? `${Math.max(...vals)}°` : '—';
    };

    const renderStopsList = (list, day, pw, ph) => {
      let n = 0;
      return list.map((p) => {
        if (p.type !== 'FOOD' && p.type !== 'TRANSIT') n += 1;
        return renderStopRow(bundle, p, n, D[day].col, pw, ph);
      }).join('');
    };

    // Toilet locations grouped by DAY
    const toiletRows = [1, 2, 3].map((d) => {
      const list = places.filter((p) => Number(p.day) === d).map((p) => {
        const loc = getVal(bundle, p.place_id, 'toilet_location');
        if (loc) return `${p.name}(${loc})`;
        if (resolveIconStatus(bundle, p.place_id, 'toilet') === 'yes') return p.name.replace(/ \(.*\)/, '');
        return '';
      }).filter(Boolean);
      if (!list.length) return '';
      return `<div style="display:flex;gap:1.5mm;padding:0.7mm 0;border-bottom:0.25mm dotted #cbd5e1;font-size:7pt;line-height:1.3"><span style="background:${D[d].col};color:#fff;font-weight:900;padding:0 1.2mm;border-radius:0.5mm;flex-shrink:0;height:fit-content">D${d}</span><span>${esc(list.join(' · '))}</span></div>`;
    }).join('');

    // Tourist info handout records
    const handouts = places.map((p) => {
      const h = getVal(bundle, p.place_id, 'local_map_handout');
      return h ? `<div><strong>${esc(p.name)}</strong>: ${esc(h)}</div>` : '';
    }).filter(Boolean).join('');

    // Matrix rows (Outside Panel 2)
    const matrixRows = spotPlaces.map((p) => {
      const dColor = (D[p.day] && D[p.day].col) || '#1c3561';
      const cells = IKEY.map(([k]) => {
        const st = resolveIconStatus(bundle, p.place_id, k);
        const [sym, col] = SYM[st] || SYM.unknown;
        return `<td style="text-align:center;font-weight:900;color:${col}">${sym}</td>`;
      }).join('');
      return `<tr><td style="text-align:left"><span class="day-dot" style="background:${dColor}">${p.day}</span>${esc(p.name.replace(' (출국편, 선실·선내)', '').replace(' 국제여객터미널', ' 터미널'))}</td>${cells}</tr>`;
    }).join('');

    // Discount table (dynamic field value -> pre_research -> default label)
    const discTargets = [
      ['관부페리', 'P03', '본인+동반 1명 20% (전화 예약 · 사전조사)'],
      ['카이쿄칸', 'P05', '수첩 1,000엔 · 개호자 1명 무료 (사전조사)'],
      ['유메타워', 'P09', '수첩 반액 380엔 · 개호인 1명 무료 (사전조사)'],
      ['고쿠라성', 'P12', '기타큐슈 시민 한정 안내 (사전조사)']
    ];
    const discRows = discTargets.map(([label, pid, fallback]) => {
      const fee = getVal(bundle, pid, 'fee_disabled');
      const proof = getVal(bundle, pid, 'discount_proof');
      const valText = fee ? `${fee}${proof ? ` (${proof})` : ''}` : fallback;
      return `<tr style="border-bottom:0.25mm dotted #c5b16c"><td style="padding:0.75mm 0;font-weight:900;width:21mm">${label}</td><td style="padding:0.75mm 0">${esc(valText)}</td></tr>`;
    }).join('');

    // Cover photo: prefer P07 or P08 cover photo, else any cover photo
    const coverImg = getCoverPhotoUrl(bundle, 'P07') || getCoverPhotoUrl(bundle, 'P08') || '';

    const wrapSheet = (html, isOutside) => {
      if (!bleed) {
        return `<div class="sheet-wrap"><div class="sheet">${html}</div></div>`;
      }
      // 3mm bleed crop marks on 426x303mm outer canvas
      const marks = [
        'left:0;top:3mm;width:2.5mm;height:0.2mm', 'left:3mm;top:0;width:0.2mm;height:2.5mm',
        'right:0;top:3mm;width:2.5mm;height:0.2mm', 'right:3mm;top:0;width:0.2mm;height:2.5mm',
        'left:0;bottom:3mm;width:2.5mm;height:0.2mm', 'left:3mm;bottom:0;width:0.2mm;height:2.5mm',
        'right:0;bottom:3mm;width:2.5mm;height:0.2mm', 'right:3mm;bottom:0;width:0.2mm;height:2.5mm'
      ].map((s) => `<i class="crop-mark" style="${s}"></i>`).join('');
      return `<div class="sheet-wrap"><div class="sheet-outer" data-side="${isOutside ? 'outside' : 'inside'}">${marks}<div class="sheet">${html}</div></div></div>`;
    };

    // OUTSIDE SHEET: [날개 138mm | 뒷면 141mm | 표지 141mm]
    const outsideHTML = `
      <i class="fold" style="left:138mm"></i>
      <i class="fold" style="left:279mm"></i>

      <!-- Panel 1: Wing (138mm) -->
      <section class="panel panel-out" style="left:0;width:138mm">
        <h2 class="out-h2">이 리플릿 보는 법</h2>
        <p style="font-size:7.6pt;line-height:1.5;color:#334155">
          휠체어 이용 청년과 시각장애 청년이 2026년 12월 20~22일 직접 다녀온 길을 바탕으로 만들었습니다. 점수 없이 사실·아이콘·실측값·한마디만 담았습니다. 안쪽을 펼치면 <strong>한 면이 하루</strong>입니다.
        </p>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:1.8mm 2mm;font-size:7.2pt;margin-top:2.8mm">
          ${IKEY.map(([, g, label]) => `<div style="display:flex;align-items:center;gap:1.2mm">${ic(g, 4.8)}<span>${label}</span></div>`).join('')}
        </div>

        <div style="display:flex;gap:3.5mm;align-items:center;font-size:7.2pt;margin-top:2.2mm;background:#f1f5f9;padding:1.4mm 2mm;border-radius:1mm">
          <span style="display:inline-flex;align-items:center;gap:1mm">${ic('ev', 4.2)} 있음</span>
          <span style="display:inline-flex;align-items:center;gap:1mm"><span style="position:relative;display:inline-block;line-height:0">${ic('ev', 4.2)}<b style="position:absolute;right:-0.7mm;top:-1mm;font-size:4.8pt;background:#fff;border-radius:50%;color:#d9730d">△</b></span> 일부·조건</span>
          <span style="display:inline-flex;align-items:center;gap:1mm">${ic('ev', 4.2, '#cfd5de')} 없음·확인</span>
        </div>

        <div style="margin-top:2.8mm;padding:2mm;background:#f8fafc;border:0.35mm solid #cbd5e1;border-radius:1.2mm">
          <div style="font-size:7.8pt;font-weight:900;margin-bottom:1mm">경사 3단계 기준 (각도° + 기울기%)</div>
          ${slopeDiagramSVG()}
        </div>

        <h3 class="out-h3">손가락으로 가리키세요 — 일본어 카드</h3>
        <div style="display:grid;grid-template-columns:1fr;gap:1.5mm">
          ${(bundle.ja_cards || []).map((c) => `
            <div class="ja-card">
              <div class="ja-card-ko">${esc(c.ko)}</div>
              <div class="ja ja-card-ja">${esc(c.ja)}</div>
            </div>
          `).join('')}
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:3mm;margin-top:3.2mm">
          <div>
            <b style="font-size:8.6pt;display:block;margin-bottom:1mm">다목적 화장실 있는 곳</b>
            ${toiletRows || '<div style="font-size:7pt;color:#64748b">현장 입력 후 자동 채워집니다.</div>'}
          </div>
          <div style="background:#e8f2fb;padding:1.8mm 2mm;border-radius:1.2mm;font-size:7pt;line-height:1.42">
            <b style="font-size:8pt;color:#1c3561;display:block;margin-bottom:0.8mm">여기서 점자·BF 지도를 받으세요</b>
            <div><strong>JR 모지코역 관광안내소</strong><br>시각장애인용 점자 지도</div>
            <div style="margin-top:0.8mm"><strong>JR 고쿠라역 3층 종합관광안내소</strong><br>필담 대응 · 배리어프리 설비 지도</div>
            <div style="margin-top:0.8mm"><strong>시모노세키항 터미널</strong><br>관광 지도 · 시설 안내</div>
            ${handouts ? `<div style="margin-top:1mm;border-top:0.25mm dashed #94a3b8;padding-top:0.8mm">${handouts}</div>` : ''}
          </div>
        </div>
      </section>

      <!-- Panel 2: Back (141mm) -->
      <section class="panel panel-out" style="left:138mm;width:141mm">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:0.8mm solid #1d2026;padding-bottom:1.3mm;margin-bottom:1.8mm">
          <b style="font-size:12.6pt">장소별 무장애 정보 한눈에</b>
          <span style="font-size:7pt;color:#475569">○ 있음 △ 일부 ✕ 없음 ? 확인</span>
        </div>

        <table class="matrix-table">
          <thead>
            <tr>
              <th style="text-align:left">장소</th>
              ${IKEY.map(([, g, lbl]) => `<th style="width:7.2mm" title="${lbl}">${ic(g, 4.4)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>${matrixRows}</tbody>
        </table>

        <div style="margin-top:3mm;background:#fff6c9;border-radius:1.4mm;padding:2.2mm 2.8mm">
          <b style="font-size:9.6pt">장애인 할인</b>
          <table style="width:100%;border-collapse:collapse;font-size:7.2pt;margin-top:0.8mm">${discRows}</table>
          <div style="font-size:7pt;margin-top:0.8mm;color:#475569">※ 한국 장애인등록증 인정 여부는 현장 확인값으로 자동 반영됩니다.</div>
        </div>

        <div style="margin-top:3mm;display:grid;grid-template-columns:1fr 25mm;gap:3mm;align-items:center">
          <div style="font-size:7.2pt;line-height:1.58">
            <b style="font-size:9pt">긴급 연락처</b><br>
            <strong>일본 구급·소방</strong> 119　<strong>경찰</strong> 110<br>
            <strong>주후쿠오카 대한민국 총영사관</strong> 092-771-0461<br>
            <strong>영사안전콜센터(24시간)</strong> +82-2-3210-0404<br>
            <strong>협회 인솔자</strong> 현장 배포본 기재
          </div>
          <div style="text-align:center;font-size:7pt;line-height:1.3">
            ${qrSVG(QR_TARGET_URL, 23)}
            <div style="margin-top:0.6mm;font-weight:800">큰 글씨·음성</div>
          </div>
        </div>

        <div style="margin-top:auto;background:#f1f5f9;border-left:1.2mm solid #1c3561;padding:2.2mm 2.8mm;font-size:7.3pt;line-height:1.52">
          <b style="font-size:9pt">현지 이동 팁</b><br>
          <strong>JR 열차</strong> — 개찰구에서 행선지를 말하면 역무원이 경사판을 놓고 하차역에 연락합니다. 출발 10~15분 전 도착.<br>
          <strong>연락선</strong> — 물때에 따라 잔교 경사가 바뀝니다. 승선 전 직원 보조 요청.<br>
          <strong>택시</strong> — 휠체어 그대로 타는 UD 택시는 수가 적어 미리 호출하세요.
        </div>
      </section>

      <!-- Panel 3: Cover (141mm) -->
      <section class="panel cover-panel" style="left:279mm;width:141mm">
        <div class="cover-hero">
          ${coverImg
            ? `<img src="${esc(coverImg)}" alt="간몬해협 표지 사진" />`
            : `<div style="text-align:center;color:rgba(255,255,255,0.9);padding:10mm;font-size:9pt;line-height:1.6">📷<br>표지 사진 예정<br><span style="font-size:7.6pt;opacity:0.8">연락선에서 본 간몬해협 (12/21 촬영)</span></div>`}
          <div class="cover-kicker">국제여객선을 활용한 해외 무장애 문화활동 코스</div>
        </div>

        <div class="cover-content">
          <h1 class="cover-title">모두의 여행길,<br>장벽 없는 문화길</h1>
          <div class="cover-sub">부산 → 시모노세키 · 기타큐슈 · 2026.12.20 – 12.23</div>

          <div class="cover-strip">
            ${[
              [1, '12/20(일) 광주 → 부산 → 관부페리', '부산항 국제여객터미널 · 선내 1박'],
              [2, '12/21(월) 시모노세키 · 모지코', '카이쿄칸 · 연락선 · 모지코 · 유메타워 · 고쿠라'],
              [3, '12/22(화) 고쿠라 → 귀국 배', '고쿠라성 · 리버워크 · 시모노세키항 · 12/23 부산 도착']
            ].map(([d, a, b]) => `
              <div class="cover-strip-row">
                <span style="background:${D[d].col};color:#fff;font-weight:900;font-size:7.6pt;padding:0.4mm 1.8mm;border-radius:0.6mm;flex-shrink:0">DAY ${d}</span>
                <div style="font-size:7.6pt;line-height:1.38"><strong>${a}</strong><br><span style="opacity:0.85">${b}</span></div>
              </div>
            `).join('')}
          </div>

          <div class="cover-kpi-grid">
            <div class="cover-kpi"><div style="font-size:7pt;opacity:0.82">코스 장소</div><div style="font-size:13pt;font-weight:900;color:#ffd84a">${places.length}<span style="font-size:7.2pt">곳</span></div></div>
            <div class="cover-kpi"><div style="font-size:7pt;opacity:0.82">실측 기록</div><div style="font-size:13pt;font-weight:900;color:#ffd84a">${measuredPlaces.length}<span style="font-size:7.2pt">곳</span></div></div>
            <div class="cover-kpi"><div style="font-size:7pt;opacity:0.82">최대 경사</div><div style="font-size:13pt;font-weight:900;color:#ffd84a">${esc(maxSlopeVal)}<span style="font-size:7.2pt">${maxSlopeUnit}</span></div></div>
          </div>

          <div style="margin-top:3mm;background:#fff;border-radius:1.2mm;padding:1.2mm 2mm;width:fit-content">${brailleBand(56)}</div>
          <div style="font-size:7pt;opacity:0.78;margin-top:0.6mm">점자 인쇄 영역 — 제목 · 연락처</div>
        </div>

        <div class="cover-footer">
          <div>주최 <strong>${esc(CONFIG.HOST_ORG_NAME || '장애인재활협회')}</strong><br>현장조사·제작 <strong>${esc(CONFIG.TEAM_NAME || '모두의 내일')}</strong></div>
          <div style="text-align:right">2026.12</div>
        </div>
      </section>
      <div class="sheet-note" style="color:rgba(255,255,255,0.68)">${esc(sourceLabel)} · 바깥면 (138/141/141mm)</div>
    `;

    // INSIDE SHEET: [DAY1 141mm | DAY2 141mm | DAY3 138mm]
    const insideHTML = `
      <i class="fold" style="left:141mm"></i>
      <i class="fold" style="left:282mm"></i>

      <!-- Panel 1: DAY 1 (141mm) -->
      <section class="panel panel-in" style="left:0;width:141mm">
        ${dayHeadHTML(1, '12월 20일(일)', '바다를 건너는 첫날', '광주 → 부산 → 관부페리', [['장소', day1.length, '곳'], ['최대경사', dayMaxSlope(day1), '']])}
        <div class="mapbox" style="border-color:${D[1].col}">
          ${ferryMapSVG(129, 68, D[1].col)}
          <span class="mapbox-tag" style="background:${D[1].col}">이동 개념도</span>
        </div>
        <div class="stops-list" style="margin-top:1.5mm">
          ${renderStopsList(day1, 1, 34, 25)}
        </div>
        <div class="tip-box" style="background:${D[1].bg};border-left:1.2mm solid ${D[1].col}">
          <b style="color:${D[1].col}">관부페리, 휠체어로 타려면</b><br>
          · 예약은 <strong>전화</strong>로 — 장애인 20% 할인은 인터넷 할인과 중복 불가<br>
          · 승선 수속 때 휠체어 사용·보조 필요를 먼저 신고<br>
          · 본인 휠체어·보조견 수하물 무료 · EV·다목적 화장실 가까운 선실 요청
        </div>
        <div class="tip-box" style="background:#f1f5f9;border-left:1.2mm solid #334155">
          <strong>선내 확인 포인트</strong> — 승선로 기울기 · 선실 문턱 · EV 크기 · 식당 테이블 높이 · 흔들릴 때 고정 안전
        </div>
        ${renderVoicesBox(bundle, 1)}
      </section>

      <!-- Panel 2: DAY 2 (141mm) -->
      <section class="panel panel-in" style="left:141mm;width:141mm">
        ${dayHeadHTML(2, '12월 21일(월)', '해협 양쪽을 걷는 날', '시모노세키 → 배 5분 → 모지코 → 고쿠라', [['장소', day2.length, '곳'], ['최대경사', dayMaxSlope(day2), '']])}
        <div class="mapbox" style="border-color:${D[2].col}">
          ${kanmonMapSVG(129, 58, D[2].col)}
          <span class="mapbox-tag" style="background:${D[2].col}">간몬해협</span>
        </div>
        ${legendLineHTML()}
        <div class="stops-list">
          ${renderStopsList(day2, 2, 21, 15.5)}
        </div>
        ${renderVoicesBox(bundle, 2)}
      </section>

      <!-- Panel 3: DAY 3 (138mm) -->
      <section class="panel panel-in" style="left:282mm;width:138mm">
        ${dayHeadHTML(3, '12월 22일(화)', '성과 강, 그리고 귀국 배', '고쿠라 → JR → 시모노세키항 → 부산', [['장소', day3.length, '곳'], ['최대경사', dayMaxSlope(day3), '']])}
        <div class="mapbox" style="border-color:${D[3].col}">
          ${kokuraDay3SVG(126, 56, D[3].col)}
          <span class="mapbox-tag" style="background:${D[3].col}">고쿠라</span>
        </div>
        ${legendLineHTML()}
        <div class="stops-list">
          ${renderStopsList(day3, 3, 27, 19.5)}
        </div>
        ${day4.length ? `<div class="tip-box" style="background:#f8fafc;border-left:1.2mm solid #1c3561"><strong>12/23(수) 도착</strong> — ${esc(day4.map((p) => `${p.time} ${p.name}`).join(' · '))}</div>` : ''}
        <div class="tip-box" style="background:${D[3].bg};border-left:1.2mm solid ${D[3].col}">
          <b style="color:${D[3].col}">귀국편 체크</b><br>
          · 시모노세키항 발권 17:30 전 · 휠체어 승선 보조 다시 요청<br>
          · 출국편과 배(하마유/성희)가 다르면 선실·EV 위치 별도 확인
        </div>
        ${renderVoicesBox(bundle, 3)}
      </section>
      <div class="sheet-note">${esc(sourceLabel)} · 안쪽면 (141/141/138mm)</div>
    `;

    document.getElementById('app').innerHTML = `
      <p class="sheet-cap"><span>바깥면 (접었을 때: 날개 138 | 뒷면 141 | 표지 141mm)</span><span>420 × 297 mm</span></p>
      ${wrapSheet(outsideHTML, true)}
      <p class="sheet-cap"><span>안쪽면 (펼쳤을 때: DAY 1 141 | DAY 2 141 | DAY 3 138mm)</span><span>420 × 297 mm</span></p>
      ${wrapSheet(insideHTML, false)}
    `;
  }

  /* -------------------- Render Accessible Large-Text / Audio View (?view=read) -------------------- */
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

  function renderReaderView(bundle, sourceLabel) {
    document.body.classList.add('reader-mode');
    document.getElementById('toolbar').style.display = 'none';
    document.getElementById('printGuideBar').style.display = 'none';

    const places = (bundle.places || []).slice().sort((a, b) => (Number(a.day) - Number(b.day)) || (Number(a.seq) - Number(b.seq)));
    const statusText = { yes: '있음', partial: '일부 가능', no: '없음', unknown: '확인 예정' };

    const placeSection = (day, title) => {
      const list = places.filter((p) => Number(p.day) === day);
      if (!list.length) return '';
      return `
        <section class="reader-section">
          <h2 style="color:${(D[day] && D[day].col) || '#1c3561'}">${title}</h2>
          ${list.map((p) => {
            const step = getVal(bundle, p.place_id, 'entry_step_cm');
            const slope = getVal(bundle, p.place_id, 'max_slope_deg');
            const door = getVal(bundle, p.place_id, 'entry_door_width_cm');
            const evSize = getVal(bundle, p.place_id, 'elevator_size');
            const evDoor = getVal(bundle, p.place_id, 'elevator_door_cm');
            const wcDoor = getVal(bundle, p.place_id, 'toilet_door_width_cm');
            const iconSummary = IKEY.map(([k, , lbl]) => `${lbl}: ${statusText[resolveIconStatus(bundle, p.place_id, k)]}`).join(', ');
            const fact = getOneLineFact(bundle, p);
            const segs = getSegments(bundle, p.place_id);
            const speech = `${p.name}. ${p.time || ''}. ${fact}. ${iconSummary}.`;
            return `
              <article class="reader-place" id="${esc(p.place_id)}">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                  <div>
                    <div style="font-size:0.85em;font-weight:800;color:#475569">${esc(p.time || '')}</div>
                    <h3 style="margin:2px 0;">${esc(p.name)} ${p.name_ja ? `<span class="ja" style="font-size:0.8em;color:#64748b">(${esc(p.name_ja)})</span>` : ''}</h3>
                  </div>
                  <button type="button" class="reader-btn" data-speak="${esc(speech)}" aria-label="${esc(p.name)} 읽어주기">🔊 듣기</button>
                </div>
                <p style="margin:6px 0">${esc(fact)}</p>
                <p style="font-size:0.9em;color:#334155"><strong>시설:</strong> ${esc(iconSummary)}</p>
                <p style="font-size:0.9em;color:#334155">
                  <strong>실측:</strong>
                  단차 ${step !== '' ? `${esc(step)}cm` : '확인 예정'} ·
                  경사 ${slope !== '' && Number.isFinite(Number(slope)) ? `${esc(slope)}° (${slopePct(Number(slope)).toFixed(1)}%)` : '확인 예정'} ·
                  문폭 ${door !== '' ? `${esc(door)}cm` : '확인 예정'}
                  ${evSize ? ` · EV내부 ${esc(evSize)}cm` : ''}
                  ${evDoor ? ` · EV문폭 ${esc(evDoor)}cm` : ''}
                  ${wcDoor ? ` · 화장실문폭 ${esc(wcDoor)}cm` : ''}
                </p>
                ${segs.length ? `<ul style="margin:6px 0 0 18px;font-size:0.9em">${segs.map((s) => `<li>${esc(s.label)}: ${esc(s.status || '?')} ${s.note ? `(${esc(s.note)})` : ''}</li>`).join('')}</ul>` : ''}
                <div style="margin-top:8px">
                  <a href="../survey/#place=${esc(p.place_id)}" style="font-size:0.85em;font-weight:800;color:#1f7fd1">이 장소 현장조사 열기 →</a>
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
          <div style="font-size:0.85em;font-weight:700;color:#ffd84a">${esc(CONFIG.HOST_ORG_NAME || '장애인재활협회')} × ${esc(CONFIG.TEAM_NAME || '모두의 내일')} · ${esc(sourceLabel)}</div>
          <h1>모두의 여행길, 장벽 없는 문화길</h1>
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
          <h2>일본어 요청 카드</h2>
          ${(bundle.ja_cards || []).map((c) => `
            <div class="reader-ja-card">
              <div>
                <div style="font-size:0.88em;color:#475569">${esc(c.ko)}</div>
                <div class="ja" style="font-size:1.15em;font-weight:900">${esc(c.ja)}</div>
              </div>
              <button type="button" class="reader-btn" data-speak-ja="${esc(c.ja)}" aria-label="일본어 음성 듣기">🔊</button>
            </div>
          `).join('')}
        </section>

        <section class="reader-section">
          <h2>긴급 연락처</h2>
          <p><strong>일본 구급·소방:</strong> 119<br><strong>경찰:</strong> 110<br><strong>주후쿠오카 대한민국 총영사관:</strong> 092-771-0461<br><strong>영사안전콜센터(24시간):</strong> +82-2-3210-0404</p>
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
      const { bundle, sourceLabel } = await loadData(params);
      const badge = document.getElementById('dataSourceBadge');
      if (badge) badge.textContent = `· ${sourceLabel}`;

      if (isRead) {
        renderReaderView(bundle, sourceLabel);
      } else {
        renderLeaflet(bundle, isBleed, sourceLabel);
      }
    } catch (err) {
      document.getElementById('app').innerHTML = `<div style="max-width:600px;margin:40px auto;padding:20px;background:#fff;border-radius:12px;color:#c23a54;font-weight:700;">리플릿 로드 오류: ${esc(err.message || err)}</div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
