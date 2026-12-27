/**
 * Offline pure-JS EAN-13 / UPC-A / EAN-8 barcode decoder.
 * Works across all browsers and Android WebViews without relying on `BarcodeDetector`.
 */

const L_PATTERNS = [
  [3, 2, 1, 1], // 0
  [2, 2, 2, 1], // 1
  [2, 1, 2, 2], // 2
  [1, 4, 1, 1], // 3
  [1, 1, 3, 2], // 4
  [1, 2, 3, 1], // 5
  [1, 1, 1, 4], // 6
  [1, 3, 1, 2], // 7
  [1, 2, 1, 3], // 8
  [3, 1, 1, 2], // 9
];

const G_PATTERNS = L_PATTERNS.map((p) => [...p].reverse());

const PARITY_MAP = {
  LLLLLL: 0,
  LLGLGG: 1,
  LLGGLG: 2,
  LLGGGL: 3,
  LGLLGG: 4,
  LGGLLG: 5,
  LGGGLL: 6,
  LGLGLG: 7,
  LGLGGL: 8,
  LGGLGL: 9,
};

function patternDistance(norm, target) {
  let err = 0;
  for (let i = 0; i < 4; i++) {
    err += Math.abs(norm[i] - target[i]);
  }
  return err;
}

function decodeDigit(runs, offset, allowG) {
  const sum = runs[offset] + runs[offset + 1] + runs[offset + 2] + runs[offset + 3];
  if (sum <= 0) return null;
  const norm = [
    (runs[offset] * 7) / sum,
    (runs[offset + 1] * 7) / sum,
    (runs[offset + 2] * 7) / sum,
    (runs[offset + 3] * 7) / sum,
  ];
  let bestDigit = -1;
  let bestParity = 'L';
  let bestErr = Infinity;
  for (let d = 0; d < 10; d++) {
    const eL = patternDistance(norm, L_PATTERNS[d]);
    if (eL < bestErr) {
      bestErr = eL;
      bestDigit = d;
      bestParity = 'L';
    }
    if (allowG) {
      const eG = patternDistance(norm, G_PATTERNS[d]);
      if (eG < bestErr) {
        bestErr = eG;
        bestDigit = d;
        bestParity = 'G';
      }
    }
  }
  if (bestErr > 1.75) return null;
  return { digit: bestDigit, parity: bestParity, err: bestErr };
}

function verifyEanChecksum(digits) {
  const len = digits.length;
  let sum = 0;
  for (let i = 0; i < len - 1; i++) {
    const weight = len === 13 ? (i % 2 === 0 ? 1 : 3) : i % 2 === 0 ? 3 : 1;
    sum += Number(digits[i]) * weight;
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(digits[len - 1]);
}

function checkGuard(runs, start, pattern) {
  let sum = 0;
  let targetSum = 0;
  for (let i = 0; i < pattern.length; i++) {
    sum += runs[start + i];
    targetSum += pattern[i];
  }
  if (sum <= 0) return false;
  const unit = sum / targetSum;
  for (let i = 0; i < pattern.length; i++) {
    if (Math.abs(runs[start + i] / unit - pattern[i]) > 0.65) return false;
  }
  return true;
}

function tryDecodeEan13(runs, startIdx) {
  if (startIdx + 59 > runs.length) return null;
  if (!checkGuard(runs, startIdx, [1, 1, 1])) return null;
  if (!checkGuard(runs, startIdx + 27, [1, 1, 1, 1, 1])) return null;
  if (!checkGuard(runs, startIdx + 56, [1, 1, 1])) return null;

  let totalErr = 0;
  let parity = '';
  let digits = '';
  for (let i = 0; i < 6; i++) {
    const d = decodeDigit(runs, startIdx + 3 + i * 4, true);
    if (!d) return null;
    parity += d.parity;
    digits += d.digit;
    totalErr += d.err;
  }
  const first = PARITY_MAP[parity];
  if (first === undefined) return null;
  let full = String(first) + digits;
  for (let i = 0; i < 6; i++) {
    const d = decodeDigit(runs, startIdx + 32 + i * 4, false);
    if (!d) return null;
    full += d.digit;
    totalErr += d.err;
  }
  if (!verifyEanChecksum(full)) return null;
  return { code: full, err: totalErr };
}

function tryDecodeEan8(runs, startIdx) {
  if (startIdx + 43 > runs.length) return null;
  if (!checkGuard(runs, startIdx, [1, 1, 1])) return null;
  if (!checkGuard(runs, startIdx + 19, [1, 1, 1, 1, 1])) return null;
  if (!checkGuard(runs, startIdx + 40, [1, 1, 1])) return null;

  let totalErr = 0;
  let full = '';
  for (let i = 0; i < 4; i++) {
    const d = decodeDigit(runs, startIdx + 3 + i * 4, false);
    if (!d) return null;
    full += d.digit;
    totalErr += d.err;
  }
  for (let i = 0; i < 4; i++) {
    const d = decodeDigit(runs, startIdx + 24 + i * 4, false);
    if (!d) return null;
    full += d.digit;
    totalErr += d.err;
  }
  if (!verifyEanChecksum(full)) return null;
  return { code: full, err: totalErr };
}

function extractRuns(luma, width, threshold) {
  const runs = [];
  const barColors = [];
  let curColor = luma[0] < threshold ? 1 : 0; // 1 = dark bar, 0 = light space
  let len = 1;
  for (let x = 1; x < width; x++) {
    const c = luma[x] < threshold ? 1 : 0;
    if (c === curColor) {
      len++;
    } else {
      runs.push(len);
      barColors.push(curColor);
      curColor = c;
      len = 1;
    }
  }
  runs.push(len);
  barColors.push(curColor);
  return { runs, barColors };
}

function scanRow(luma, width, threshold) {
  const { runs, barColors } = extractRuns(luma, width, threshold);
  if (runs.length < 43) return null;
  let best = null;
  for (let i = 0; i <= runs.length - 43; i++) {
    if (barColors[i] !== 1) continue; // must start on a dark bar
    const hit13 = tryDecodeEan13(runs, i);
    if (hit13 && (!best || hit13.err < best.err)) best = hit13;
    const hit8 = tryDecodeEan8(runs, i);
    if (hit8 && (!best || hit8.err < best.err)) best = hit8;
  }
  return best;
}

/**
 * Decodes EAN-13 / UPC-A / EAN-8 from an ImageData-like object `{ data, width, height }`.
 * Returns the barcode string or `null`.
 */
export function decodeBarcodeFromImageData(imageData) {
  if (!imageData || !imageData.data || imageData.width < 80 || imageData.height < 20) return null;
  const { data, width, height } = imageData;
  const rowCount = Math.min(20, Math.max(8, Math.floor(height / 10)));
  const votes = new Map();
  let bestSingle = null;
  const luma = new Float32Array(width);

  for (let r = 0; r < rowCount; r++) {
    const y = Math.floor(height * (0.25 + (0.5 * r) / Math.max(1, rowCount - 1)));
    const rowOffset = y * width * 4;
    let min = 255;
    let max = 0;
    for (let x = 0; x < width; x++) {
      const idx = rowOffset + x * 4;
      const v = data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114;
      luma[x] = v;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    if (max - min < 40) continue;
    const base = (min + max) / 2;
    for (const shift of [0, -0.1, 0.1]) {
      const hit = scanRow(luma, width, base + (max - min) * shift);
      if (hit) {
        const count = (votes.get(hit.code) || 0) + 1;
        votes.set(hit.code, count);
        if (!bestSingle || hit.err < bestSingle.err) bestSingle = hit;
        if (count >= 2) return hit.code;
        break;
      }
    }
  }
  // If only 1 scanline decoded cleanly with very low error, accept it (helps with tilted/small photos)
  if (bestSingle && bestSingle.err < 6.0) return bestSingle.code;
  return null;
}

export const __internal = { verifyEanChecksum };
