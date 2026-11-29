/**
 * @fileoverview Pure-JS reference implementation of Meta ThreatExchange PDQ
 * perceptual image hashing, aligned bit-for-bit with facebook/ThreatExchange
 * commit c91e539d0654fae57e553160c15060dfa10cddb8.
 *
 * Pipeline (matching pdq/python/pdqhashing/hasher/pdq_hasher.py):
 *  1. BT.601 RGB -> float luminance
 *  2. 2-pass Jarosz 1D box filter (4-phase sliding window) + decimation to 64x64
 *  3. Image-domain gradient quality score (0..100)
 *  4. 64x64 -> 16x16 Type-II 2D DCT (AC frequencies 1..16)
 *  5. Torben median thresholding -> 256-bit Hash256 (16 x 16-bit words, w[15]..w[0])
 */

export const PDQ_ALGORITHM_VERSION = "ThreatExchange-PDQ-v1-JS";
export const DEFAULT_MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MiB
export const DEFAULT_MAX_PIXELS = 4_194_304; // ~4.2 MP (2048x2048) -> <= ~50 MB peak in worker
export const DEFAULT_MAX_DECODED_PIXELS = 16_777_216; // 16.7 MP (4096x4096) decompression-bomb cap
export const DEFAULT_MAX_DIMENSION = 4096;
export const DEFAULT_MIN_DIMENSION = 64; // Matches PDQ 64x64 DCT grid; <64px upsampling produces zero-energy AC blocks

const DCT_SIZE = 64;
const OUT_SIZE = 16;
const PDQ_NUM_JAROSZ_XY_PASSES = 2;
const PDQ_JAROSZ_WINDOW_SIZE_DIVISOR = 128;

// Precompute 16x64 1D DCT-II basis matrix for rows 1..16 (skipping DC row 0)
const DCT_MATRIX = (() => {
  const scale = Math.sqrt(2 / DCT_SIZE);
  const mat = new Float64Array(OUT_SIZE * DCT_SIZE);
  for (let u = 0; u < OUT_SIZE; u++) {
    const freq = u + 1;
    for (let x = 0; x < DCT_SIZE; x++) {
      mat[u * DCT_SIZE + x] =
        scale * Math.cos((Math.PI / 2 / DCT_SIZE) * freq * (2 * x + 1));
    }
  }
  return mat;
})();

// Reusable small working buffers for 64x64 -> 16x16 stages (zeroed after each call)
const WORK_BUF_64 = new Float64Array(DCT_SIZE * DCT_SIZE);
const WORK_INTER_16X64 = new Float64Array(OUT_SIZE * DCT_SIZE);
const WORK_DCT_16 = new Float64Array(OUT_SIZE * OUT_SIZE);
const WORK_WORDS_16 = new Uint16Array(16);

/**
 * Computes Jarosz filter window size matching ThreatExchange pdq_hasher.py.
 * @param {number} dimension
 * @returns {number}
 */
export function computeJaroszFilterWindowSize(dimension) {
  return Math.floor((dimension + PDQ_JAROSZ_WINDOW_SIZE_DIVISOR - 1) / PDQ_JAROSZ_WINDOW_SIZE_DIVISOR);
}

/**
 * Exact 4-phase 1D box filter matching ThreatExchange box1DFloat.
 */
function box1DFloat(inVec, inStart, outVec, outStart, vectorLength, stride, fullWindowSize) {
  const halfWindowSize = Math.floor((fullWindowSize + 2) / 2); // 7->4, 8->5
  const phase1Nreps = halfWindowSize - 1;
  const phase2Nreps = fullWindowSize - halfWindowSize + 1;
  const phase3Nreps = vectorLength - fullWindowSize;
  const phase4Nreps = halfWindowSize - 1;

  let li = 0;
  let ri = 0;
  let oi = 0;
  let sum = 0.0;
  let currentWindowSize = 0;

  // Phase 1: accumulate initial sum, no writes
  for (let i = 0; i < phase1Nreps; i++) {
    sum += inVec[inStart + ri];
    currentWindowSize += 1;
    ri += stride;
  }
  // Phase 2: initial writes with growing window
  for (let i = 0; i < phase2Nreps; i++) {
    sum += inVec[inStart + ri];
    currentWindowSize += 1;
    outVec[outStart + oi] = sum / currentWindowSize;
    ri += stride;
    oi += stride;
  }
  // Phase 3: full-window sliding writes
  for (let i = 0; i < phase3Nreps; i++) {
    sum += inVec[inStart + ri];
    sum -= inVec[inStart + li];
    outVec[outStart + oi] = sum / currentWindowSize;
    li += stride;
    ri += stride;
    oi += stride;
  }
  // Phase 4: trailing writes with shrinking window
  for (let i = 0; i < phase4Nreps; i++) {
    sum -= inVec[inStart + li];
    currentWindowSize -= 1;
    outVec[outStart + oi] = sum / currentWindowSize;
    li += stride;
    oi += stride;
  }
}

function jaroszFilterFloat(buffer1, buffer2, numRows, numCols, windowSizeAlongRows, windowSizeAlongCols) {
  for (let pass = 0; pass < PDQ_NUM_JAROSZ_XY_PASSES; pass++) {
    for (let r = 0; r < numRows; r++) {
      box1DFloat(buffer1, r * numCols, buffer2, r * numCols, numCols, 1, windowSizeAlongRows);
    }
    for (let c = 0; c < numCols; c++) {
      box1DFloat(buffer2, c, buffer1, c, numRows, numCols, windowSizeAlongCols);
    }
  }
}

function decimateFloat(inBuf, numRows, numCols, outBuf64) {
  for (let r = 0; r < DCT_SIZE; r++) {
    const ini = Math.floor(((r + 0.5) * numRows) / DCT_SIZE);
    for (let c = 0; c < DCT_SIZE; c++) {
      const inj = Math.floor(((c + 0.5) * numCols) / DCT_SIZE);
      outBuf64[r * DCT_SIZE + c] = inBuf[ini * numCols + inj];
    }
  }
}

function computeImageDomainQuality(buf64) {
  let gradientSum = 0;
  for (let r = 0; r < DCT_SIZE - 1; r++) {
    for (let c = 0; c < DCT_SIZE; c++) {
      const u = buf64[r * DCT_SIZE + c];
      const v = buf64[(r + 1) * DCT_SIZE + c];
      const d = Math.trunc(((u - v) * 100) / 255);
      gradientSum += Math.abs(d);
    }
  }
  for (let r = 0; r < DCT_SIZE; r++) {
    for (let c = 0; c < DCT_SIZE - 1; c++) {
      const u = buf64[r * DCT_SIZE + c];
      const v = buf64[r * DCT_SIZE + c + 1];
      const d = Math.trunc(((u - v) * 100) / 255);
      gradientSum += Math.abs(d);
    }
  }
  let quality = Math.trunc(gradientSum / 90);
  if (quality > 100) quality = 100;
  if (quality < 0) quality = 0;
  return quality;
}

function dct64To16(buf64, inter16x64, out16x16) {
  for (let i = 0; i < OUT_SIZE; i++) {
    for (let j = 0; j < DCT_SIZE; j++) {
      let sum = 0.0;
      for (let k = 0; k < DCT_SIZE; k++) {
        sum += DCT_MATRIX[i * DCT_SIZE + k] * buf64[k * DCT_SIZE + j];
      }
      inter16x64[i * DCT_SIZE + j] = sum;
    }
  }
  for (let i = 0; i < OUT_SIZE; i++) {
    for (let j = 0; j < OUT_SIZE; j++) {
      let sum = 0.0;
      for (let k = 0; k < DCT_SIZE; k++) {
        sum += inter16x64[i * DCT_SIZE + k] * DCT_MATRIX[j * DCT_SIZE + k];
      }
      out16x16[i * OUT_SIZE + j] = sum;
    }
  }
}

/**
 * Exact Torben median algorithm matching ThreatExchange MatrixUtil.torben.
 * Operates in O(1) extra memory.
 */
function torben256(values) {
  const n = 256;
  const midn = 128; // int((n + 1) / 2)
  let min = values[0];
  let max = values[0];
  for (let i = 1; i < n; i++) {
    const v = values[i];
    if (v < min) min = v;
    if (v > max) max = v;
  }

  let guess = 0;
  let maxltguess = 0;
  let mingtguess = 0;
  let less = 0;
  let greater = 0;
  let equal = 0;

  while (true) {
    guess = (min + max) / 2;
    less = 0;
    greater = 0;
    equal = 0;
    maxltguess = min;
    mingtguess = max;

    for (let i = 0; i < n; i++) {
      const v = values[i];
      if (v < guess) {
        less += 1;
        if (v > maxltguess) maxltguess = v;
      } else if (v > guess) {
        greater += 1;
        if (v < mingtguess) mingtguess = v;
      } else {
        equal += 1;
      }
    }

    if (less <= midn && greater <= midn) {
      break;
    } else if (less > greater) {
      max = maxltguess;
    } else {
      min = mingtguess;
    }
  }

  if (less >= midn) return maxltguess;
  if (less + equal >= midn) return guess;
  return mingtguess;
}

/**
 * Validates dimensions and computes a 256-bit PDQ hash from an RGBA buffer.
 * Performs best-effort zeroing of internal buffers before returning (note: JS
 * TypedArray zeroing does not guarantee physical RAM erasure across GC/OS swap).
 *
 * @param {Uint8Array | Uint8ClampedArray} rgbaBytes
 * @param {number} width
 * @param {number} height
 * @param {{ zeroInputBuffer?: boolean, maxPixels?: number, maxDimension?: number }} [options]
 * @returns {{ hashHex: string, quality: number, algorithmVersion: string, durationMs: number }}
 */
export function computePdqFromRgba(rgbaBytes, width, height, options = {}) {
  const maxPixels = options.maxPixels ?? DEFAULT_MAX_PIXELS;
  const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION;

  if (
    !rgbaBytes ||
    typeof rgbaBytes.length !== "number" ||
    !Number.isInteger(width) ||
    !Number.isInteger(height)
  ) {
    throw new TypeError("Invalid RGBA buffer or image dimensions.");
  }
  if (
    width < DEFAULT_MIN_DIMENSION ||
    height < DEFAULT_MIN_DIMENSION ||
    width > maxDimension ||
    height > maxDimension
  ) {
    throw new RangeError(
      `Image dimensions (${width}x${height}) outside allowed bounds [${DEFAULT_MIN_DIMENSION}..${maxDimension}].`
    );
  }
  const totalPixels = width * height;
  if (totalPixels > maxPixels) {
    throw new RangeError(
      `Image pixel count (${totalPixels}) exceeds limit (${maxPixels}).`
    );
  }
  if (rgbaBytes.length !== totalPixels * 4) {
    throw new RangeError(
      `RGBA buffer length (${rgbaBytes.length}) does not match ${width}x${height}x4.`
    );
  }

  const start = performance.now();
  const luma = new Float64Array(totalPixels);
  const temp = new Float64Array(totalPixels);

  try {
    for (let i = 0; i < totalPixels; i++) {
      const idx = i * 4;
      luma[i] =
        0.299 * rgbaBytes[idx] +
        0.587 * rgbaBytes[idx + 1] +
        0.114 * rgbaBytes[idx + 2];
    }

    const winAlongRows = computeJaroszFilterWindowSize(width);
    const winAlongCols = computeJaroszFilterWindowSize(height);
    jaroszFilterFloat(luma, temp, height, width, winAlongRows, winAlongCols);

    decimateFloat(luma, height, width, WORK_BUF_64);
    const quality = computeImageDomainQuality(WORK_BUF_64);
    dct64To16(WORK_BUF_64, WORK_INTER_16X64, WORK_DCT_16);
    const dctMedian = torben256(WORK_DCT_16);

    // Pack 256 bits into 16 x 16-bit words matching Hash256.setBit(i * 16 + j)
    WORK_WORDS_16.fill(0);
    for (let k = 0; k < 256; k++) {
      if (WORK_DCT_16[k] > dctMedian) {
        WORK_WORDS_16[(k & 255) >> 4] |= 1 << (k & 15);
      }
    }

    // Serialize w[15] down to w[0] as 4-char lowercase hex matching Hash256.__str__
    let hashHex = "";
    for (let w = 15; w >= 0; w--) {
      hashHex += WORK_WORDS_16[w].toString(16).padStart(4, "0");
    }

    const durationMs = Number((performance.now() - start).toFixed(3));
    return {
      hashHex,
      quality,
      algorithmVersion: PDQ_ALGORITHM_VERSION,
      durationMs,
    };
  } finally {
    luma.fill(0);
    temp.fill(0);
    WORK_BUF_64.fill(0);
    WORK_INTER_16X64.fill(0);
    WORK_DCT_16.fill(0);
    WORK_WORDS_16.fill(0);
    if (options.zeroInputBuffer && typeof rgbaBytes.fill === "function") {
      rgbaBytes.fill(0);
    }
  }
}

/**
 * Computes Hamming distance between two 64-character hex PDQ hashes.
 * @param {string} hexA
 * @param {string} hexB
 * @returns {number}
 */
export function hammingDistanceHex(hexA, hexB) {
  if (
    typeof hexA !== "string" ||
    typeof hexB !== "string" ||
    !/^[0-9a-fA-F]{64}$/.test(hexA) ||
    !/^[0-9a-fA-F]{64}$/.test(hexB)
  ) {
    throw new TypeError("PDQ hashes must be 64-character hexadecimal strings.");
  }
  let distance = 0;
  for (let i = 0; i < 64; i += 2) {
    let xor = parseInt(hexA.slice(i, i + 2), 16) ^ parseInt(hexB.slice(i, i + 2), 16);
    while (xor > 0) {
      distance += xor & 1;
      xor >>= 1;
    }
  }
  return distance;
}
