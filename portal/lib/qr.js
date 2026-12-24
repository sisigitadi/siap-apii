/**
 * SIAP APII - ISO/IEC 18004 QR Code Encoder + EMVCo QRIS CRC16 Helper (Zero-Dependency)
 * Supports Byte-mode encoding Versions 1..14 (ECC Level M, auto-fallback Level L up to 458 UTF-8 bytes)
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.QrLib = api;
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // GF(256) log / antilog tables for primitive polynomial 0x11D
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGfTables() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11D;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeEcc(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(data.length + ecCount);
    res.set(data, 0);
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

  // [version, ecLevel('M'|'L'), totalCw, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data]
  const VERSION_SPECS = [
    [1, 'M', 26, 10, 1, 16, 0, 0],
    [2, 'M', 44, 16, 1, 28, 0, 0],
    [3, 'M', 70, 26, 1, 44, 0, 0],
    [4, 'M', 100, 18, 2, 32, 0, 0],
    [5, 'M', 134, 24, 2, 43, 0, 0],
    [6, 'M', 172, 16, 4, 27, 0, 0],
    [7, 'M', 196, 18, 4, 31, 0, 0],
    [8, 'M', 242, 22, 2, 38, 2, 39],
    [9, 'M', 292, 22, 3, 36, 2, 37],
    [10, 'M', 346, 26, 4, 43, 1, 44],
    [11, 'M', 404, 30, 1, 50, 4, 51],
    [12, 'M', 466, 22, 6, 36, 2, 37],
    [13, 'M', 532, 22, 8, 37, 1, 38],
    [14, 'M', 581, 24, 4, 40, 5, 41],
    [14, 'L', 581, 30, 3, 115, 1, 116]
  ];

  const ALIGNMENT_POS = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50],
    11: [6, 30, 54],
    12: [6, 32, 58],
    13: [6, 34, 62],
    14: [6, 26, 46, 66]
  };

  function utf8ToBytes(str) {
    const s = String(str == null ? '' : str);
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(s));
    }
    const out = [];
    for (let i = 0; i < s.length; i++) {
      let c = s.charCodeAt(i);
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
      } else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < s.length) {
        const c2 = s.charCodeAt(++i);
        const cp = ((c - 0xD800) << 10) + (c2 - 0xDC00) + 0x10000;
        out.push(
          0xF0 | (cp >> 18),
          0x80 | ((cp >> 12) & 0x3F),
          0x80 | ((cp >> 6) & 0x3F),
          0x80 | (cp & 0x3F)
        );
      } else {
        out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
      }
    }
    return out;
  }

  function bitLength(n) {
    let len = 0;
    let v = n;
    while (v > 0) {
      len++;
      v >>>= 1;
    }
    return len;
  }

  function computeFormatBits(ecLevel, maskId) {
    const ecBits = ecLevel === 'L' ? 1 : 0; // M = 00, L = 01
    const data = (ecBits << 3) | (maskId & 7);
    let rem = data << 10;
    while (bitLength(rem) >= 11) {
      rem ^= 0x537 << (bitLength(rem) - 11);
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function computeVersionBits(version) {
    let rem = version << 12;
    while (bitLength(rem) >= 13) {
      rem ^= 0x1F25 << (bitLength(rem) - 13);
    }
    return (version << 12) | rem;
  }

  function selectSpec(byteLen) {
    for (let i = 0; i < VERSION_SPECS.length; i++) {
      const spec = VERSION_SPECS[i];
      const ver = spec[0];
      const totalDataCw = spec[4] * spec[5] + spec[6] * spec[7];
      const countBits = ver <= 9 ? 8 : 16;
      const overheadBits = 4 + countBits;
      const maxBytes = Math.floor((totalDataCw * 8 - overheadBits) / 8);
      if (byteLen <= maxBytes) {
        return {
          spec,
          totalDataCw,
          countBits,
          maxBytes
        };
      }
    }
    const last = VERSION_SPECS[VERSION_SPECS.length - 1];
    const totalDataCw = last[4] * last[5] + last[6] * last[7];
    return {
      spec: last,
      totalDataCw,
      countBits: 16,
      maxBytes: Math.floor((totalDataCw * 8 - 20) / 8)
    };
  }

  function encodeDataBits(bytes, totalDataCw, countBits) {
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >>> i) & 1);
      }
    };

    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, countBits);
    for (let i = 0; i < bytes.length; i++) {
      pushBits(bytes[i] & 0xFF, 8);
    }

    const capacityBits = totalDataCw * 8;
    const terminatorLen = Math.min(4, capacityBits - bits.length);
    for (let i = 0; i < terminatorLen; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = new Uint8Array(totalDataCw);
    let idx = 0;
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      codewords[idx++] = b;
    }

    const pads = [0xEC, 0x11];
    let padIdx = 0;
    while (idx < totalDataCw) {
      codewords[idx++] = pads[padIdx % 2];
      padIdx++;
    }
    return codewords;
  }

  function interleaveBlocks(codewords, spec) {
    const ecPerBlock = spec[3];
    const g1Blocks = spec[4];
    const g1Data = spec[5];
    const g2Blocks = spec[6];
    const g2Data = spec[7];

    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;

    for (let i = 0; i < g1Blocks; i++) {
      const blk = codewords.slice(offset, offset + g1Data);
      offset += g1Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeEcc(blk, ecPerBlock));
    }
    for (let i = 0; i < g2Blocks; i++) {
      const blk = codewords.slice(offset, offset + g2Data);
      offset += g2Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeEcc(blk, ecPerBlock));
    }

    const interleaved = [];
    const maxDataLen = Math.max(g1Data, g2Data || 0);
    for (let col = 0; col < maxDataLen; col++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (col < dataBlocks[b].length) interleaved.push(dataBlocks[b][col]);
      }
    }
    for (let col = 0; col < ecPerBlock; col++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        interleaved.push(ecBlocks[b][col]);
      }
    }
    return interleaved;
  }

  function buildFunctionMatrix(version) {
    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, dark) => {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      modules[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    };

    const drawFinder = (top, left) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = top + dr;
          const c = left + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          let dark = false;
          if (inBox) {
            const border = dr === 0 || dr === 6 || dc === 0 || dc === 6;
            const inner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
            dark = border || inner;
          }
          setFunc(r, c, dark);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Alignment patterns
    const coords = ALIGNMENT_POS[version] || [];
    for (let i = 0; i < coords.length; i++) {
      for (let j = 0; j < coords.length; j++) {
        const cr = coords[i];
        const cc = coords[j];
        if (isFunc[cr][cc]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dist = Math.max(Math.abs(dr), Math.abs(dc));
            setFunc(cr + dr, cc + dc, dist === 2 || dist === 0);
          }
        }
      }
    }

    // Dark module + reserve format info areas
    setFunc(size - 8, 8, true);
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        if (!isFunc[8][i]) setFunc(8, i, false);
        if (!isFunc[i][8]) setFunc(i, 8, false);
      }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, false);
      if (i < 7) setFunc(size - 1 - i, 8, false);
    }

    // Version info for >= 7
    if (version >= 7) {
      const vBits = computeVersionBits(version);
      for (let i = 0; i < 18; i++) {
        const bit = ((vBits >>> i) & 1) === 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    return { size, modules, isFunc };
  }

  function placeDataAndMask(base, codewords, ecLevel, maskId) {
    const size = base.size;
    const mat = base.modules.map(row => new Uint8Array(row));
    const isFunc = base.isFunc;

    // Place codewords in zig-zag order
    const totalCodewords = codewords.length;
    let bitIdx = 0;
    const totalBits = totalCodewords * 8;

    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        const upward = ((right + 1) & 2) === 0;
        const r = upward ? (size - 1 - vert) : vert;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (isFunc[r][c]) continue;
          let dark = false;
          if (bitIdx < totalBits) {
            const byteVal = codewords[bitIdx >>> 3];
            dark = ((byteVal >>> (7 - (bitIdx & 7))) & 1) === 1;
            bitIdx++;
          }
          let invert = false;
          switch (maskId) {
            case 0: invert = (r + c) % 2 === 0; break;
            case 1: invert = r % 2 === 0; break;
            case 2: invert = c % 3 === 0; break;
            case 3: invert = (r + c) % 3 === 0; break;
            case 4: invert = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; break;
            case 5: invert = ((r * c) % 2 + (r * c) % 3) === 0; break;
            case 6: invert = (((r * c) % 2 + (r * c) % 3) % 2) === 0; break;
            case 7: invert = (((r + c) % 2 + (r * c) % 3) % 2) === 0; break;
          }
          mat[r][c] = (dark !== invert) ? 1 : 0;
        }
      }
    }

    // Write format info
    const fBits = computeFormatBits(ecLevel, maskId);
    for (let i = 0; i <= 5; i++) mat[8][i] = (fBits >>> (14 - i)) & 1;
    mat[8][7] = (fBits >>> 8) & 1;
    mat[8][8] = (fBits >>> 7) & 1;
    mat[7][8] = (fBits >>> 6) & 1;
    for (let i = 9; i < 15; i++) mat[14 - i][8] = (fBits >>> (14 - i)) & 1;

    for (let i = 0; i < 8; i++) mat[8][size - 1 - i] = (fBits >>> i) & 1;
    for (let i = 0; i < 7; i++) mat[size - 1 - i][8] = (fBits >>> (14 - i)) & 1;
    mat[size - 8][8] = 1;

    return mat;
  }

  function scoreMaskPenalty(mat) {
    const size = mat.length;
    let penalty = 0;

    // Rule 1: adjacent modules
    for (let r = 0; r < size; r++) {
      let runRow = 1;
      let runCol = 1;
      for (let c = 1; c < size; c++) {
        if (mat[r][c] === mat[r][c - 1]) runRow++;
        else {
          if (runRow >= 5) penalty += 3 + (runRow - 5);
          runRow = 1;
        }
        if (mat[c][r] === mat[c - 1][r]) runCol++;
        else {
          if (runCol >= 5) penalty += 3 + (runCol - 5);
          runCol = 1;
        }
      }
      if (runRow >= 5) penalty += 3 + (runRow - 5);
      if (runCol >= 5) penalty += 3 + (runCol - 5);
    }

    // Rule 2: 2x2 blocks
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = mat[r][c];
        if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) {
          penalty += 3;
        }
      }
    }

    // Rule 3: finder-like 1:1:3:1:1 patterns
    const p1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    const p2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c <= size - 11; c++) {
        let m1r = true, m2r = true, m1c = true, m2c = true;
        for (let k = 0; k < 11; k++) {
          if (mat[r][c + k] !== p1[k]) m1r = false;
          if (mat[r][c + k] !== p2[k]) m2r = false;
          if (mat[c + k][r] !== p1[k]) m1c = false;
          if (mat[c + k][r] !== p2[k]) m2c = false;
        }
        if (m1r || m2r) penalty += 40;
        if (m1c || m2c) penalty += 40;
      }
    }

    // Rule 4: dark ratio
    let darkCount = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        darkCount += mat[r][c];
      }
    }
    const pct = (darkCount * 100) / (size * size);
    const prev5 = Math.abs(Math.floor(pct / 5) * 5 - 50) / 5;
    const next5 = Math.abs(Math.ceil(pct / 5) * 5 - 50) / 5;
    penalty += Math.min(prev5, next5) * 10;
    return penalty;
  }

  function encodeMatrix(text) {
    let bytes = utf8ToBytes(text == null ? '' : String(text));
    const sel = selectSpec(bytes.length);
    if (bytes.length > sel.maxBytes) {
      bytes = bytes.slice(0, sel.maxBytes);
    }
    const version = sel.spec[0];
    const ecLevel = sel.spec[1];
    const dataCw = encodeDataBits(bytes, sel.totalDataCw, sel.countBits);
    const fullCw = interleaveBlocks(dataCw, sel.spec);
    const base = buildFunctionMatrix(version);

    let bestMask = 0;
    let bestPenalty = Infinity;
    let bestMatrix = null;
    for (let mask = 0; mask < 8; mask++) {
      const candidate = placeDataAndMask(base, fullCw, ecLevel, mask);
      const pen = scoreMaskPenalty(candidate);
      if (pen < bestPenalty) {
        bestPenalty = pen;
        bestMask = mask;
        bestMatrix = candidate;
      }
    }

    return {
      version,
      ecLevel,
      mask: bestMask,
      size: base.size,
      modules: bestMatrix
    };
  }

  function toSvg(text, opts) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const px = Number(o.size) > 0 ? Number(o.size) : 210;
    const quiet = Number.isInteger(o.quietZone) && o.quietZone >= 0 ? o.quietZone : 4;
    const fg = String(o.fg || '#1F2937');
    const bg = String(o.bg || '#FFFFFF');
    const label = String(o.ariaLabel || 'Kode QR Verifikasi');

    const qr = encodeMatrix(text);
    const n = qr.size;
    const total = n + quiet * 2;

    // Merge contiguous horizontal dark runs into single <path> for compact crisp SVG
    let d = '';
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        if (qr.modules[r][c]) {
          const start = c;
          while (c < n && qr.modules[r][c]) c++;
          d += `M${start + quiet},${r + quiet}h${c - start}v1h-${c - start}z`;
        } else {
          c++;
        }
      }
    }

    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${total} ${total}" ` +
      `shape-rendering="crispEdges" role="img" aria-label="${label.replace(/"/g, '&quot;')}">` +
      `<rect width="${total}" height="${total}" fill="${bg}"/>` +
      `<path d="${d}" fill="${fg}"/>` +
      `</svg>`
    );
  }

  function drawToCanvas(canvas, text, opts) {
    if (!canvas || typeof canvas.getContext !== 'function') return;
    const o = opts && typeof opts === 'object' ? opts : {};
    const ctx = canvas.getContext('2d');
    const width = canvas.width || 84;
    const height = canvas.height || width;
    const size = Math.min(width, height);
    const fg = String(o.fg || '#1F2937');
    const bg = String(o.bg || '#FFFFFF');
    const quiet = Number.isInteger(o.quietZone) && o.quietZone >= 0 ? o.quietZone : 2;

    const qr = encodeMatrix(text);
    const totalModules = qr.size + quiet * 2;
    const cell = Math.max(1, Math.floor(size / totalModules));
    const drawnSize = cell * totalModules;
    const padX = Math.floor((width - drawnSize) / 2);
    const padY = Math.floor((height - drawnSize) / 2);

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = fg;

    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          ctx.fillRect(padX + (c + quiet) * cell, padY + (r + quiet) * cell, cell, cell);
        }
      }
    }
  }

  function crc16Ccitt(input) {
    const bytes = utf8ToBytes(input);
    let crc = 0xFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc ^= (bytes[i] << 8);
      for (let b = 0; b < 8; b++) {
        if (crc & 0x8000) crc = ((crc << 1) ^ 0x1021) & 0xFFFF;
        else crc = (crc << 1) & 0xFFFF;
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  function parseEmvTlv(payload) {
    const s = String(payload || '').trim();
    const tags = [];
    let i = 0;
    while (i + 4 <= s.length) {
      const id = s.slice(i, i + 2);
      const lenStr = s.slice(i + 2, i + 4);
      if (!/^\d{2}$/.test(id) || !/^\d{2}$/.test(lenStr)) {
        return { ok: false, error: 'Format TLV EMVCo tidak valid pada posisi ' + i };
      }
      const len = parseInt(lenStr, 10);
      const valStart = i + 4;
      const valEnd = valStart + len;
      if (valEnd > s.length) {
        return { ok: false, error: 'Panjang nilai TLV melebihi string payload pada tag ' + id };
      }
      tags.push({ id, value: s.slice(valStart, valEnd) });
      i = valEnd;
    }
    if (i !== s.length) {
      return { ok: false, error: 'Sisa karakter tidak terparsing di akhir payload QRIS' };
    }
    return { ok: true, tags };
  }

  function serializeTlv(id, val) {
    const v = String(val == null ? '' : val);
    return id + String(v.length).padStart(2, '0') + v;
  }

  function buildDynamicQris(staticPayload, amount, refLabel) {
    const raw = String(staticPayload || '').trim();
    if (!raw || !raw.startsWith('000201')) {
      return { ok: false, error: 'Payload QRIS statis harus diawali 000201 (EMVCo standar BI/ASPI).' };
    }
    const crcIdx = raw.lastIndexOf('6304');
    if (crcIdx < 10 || crcIdx + 8 !== raw.length) {
      return { ok: false, error: 'Payload QRIS statis harus diakhiri tag CRC 6304XXXX.' };
    }
    const expectedCrc = crc16Ccitt(raw.slice(0, crcIdx + 4));
    const actualCrc = raw.slice(crcIdx + 4).toUpperCase();
    if (expectedCrc !== actualCrc) {
      return { ok: false, error: 'Checksum CRC16 QRIS statis tidak valid (harus ' + expectedCrc + ').' };
    }

    const parsed = parseEmvTlv(raw.slice(0, crcIdx));
    if (!parsed.ok) return parsed;

    const intAmount = Math.round(Number(amount) || 0);
    const cleaned = [];
    let merchantName = '';
    let merchantCity = '';
    let has54 = false;

    for (let i = 0; i < parsed.tags.length; i++) {
      const t = parsed.tags[i];
      if (t.id === '59') merchantName = t.value;
      if (t.id === '60') merchantCity = t.value;
      if (t.id === '01') {
        cleaned.push({ id: '01', value: intAmount > 0 ? '12' : t.value });
        continue;
      }
      if (t.id === '54') {
        if (intAmount > 0) {
          cleaned.push({ id: '54', value: String(intAmount) });
          has54 = true;
        }
        continue;
      }
      if (t.id === '58' && !has54 && intAmount > 0) {
        cleaned.push({ id: '54', value: String(intAmount) });
        has54 = true;
      }
      cleaned.push(t);
    }

    if (intAmount > 0 && !has54) {
      cleaned.push({ id: '54', value: String(intAmount) });
    }
    if (refLabel) {
      const cleanRef = String(refLabel).replace(/[^A-Za-z0-9._-]/g, '').slice(0, 25);
      if (cleanRef && !cleaned.some(t => t.id === '62')) {
        cleaned.push({ id: '62', value: serializeTlv('05', cleanRef) });
      }
    }

    const body = cleaned.map(t => serializeTlv(t.id, t.value)).join('') + '6304';
    const full = body + crc16Ccitt(body);
    return {
      ok: true,
      payload: full,
      merchantName,
      merchantCity
    };
  }

  return {
    encodeMatrix,
    toSvg,
    drawToCanvas,
    crc16Ccitt,
    parseEmvTlv,
    buildDynamicQris
  };
}));
