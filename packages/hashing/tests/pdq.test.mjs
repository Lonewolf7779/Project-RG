import test from "node:test";
import assert from "node:assert/strict";
import {
  computePdqFromRgba,
  hammingDistanceHex,
  hashImageFileInBrowser,
  DEFAULT_MAX_FILE_BYTES,
  DEFAULT_MAX_PIXELS,
  PDQ_ALGORITHM_VERSION,
} from "../src/index.mjs";

/**
 * Official Meta ThreatExchange PDQ reference vectors generated independently
 * from facebook/ThreatExchange commit c91e539d0654fae57e553160c15060dfa10cddb8
 * (pdq/python/pdqhashing/hasher/pdq_hasher.py).
 */
const THREATEXCHANGE_COMMIT = "c91e539d0654fae57e553160c15060dfa10cddb8";

function makeSynthetic512Shapes() {
  const w = 512, h = 512;
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      buf[idx] = Math.trunc((x * 255) / 512);
      buf[idx + 1] = Math.trunc((y * 255) / 512);
      buf[idx + 2] = ((Math.floor(x / 32) + Math.floor(y / 32)) % 2) * 180;
      buf[idx + 3] = 255;
    }
  }
  return { buf, w, h };
}

function makeSynthetic256Stripes() {
  const w = 256, h = 256;
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const v = Math.floor((x + y) / 16) % 2 === 0 ? 230 : 30;
      buf[idx] = v;
      buf[idx + 1] = (x * 2) & 255;
      buf[idx + 2] = (y * 2) & 255;
      buf[idx + 3] = 255;
    }
  }
  return { buf, w, h };
}

function makeSynthetic512Smooth() {
  const w = 512, h = 512;
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      buf[idx] = Math.trunc((x * 255) / 512);
      buf[idx + 1] = Math.trunc((y * 255) / 512);
      buf[idx + 2] = 100;
      buf[idx + 3] = 255;
    }
  }
  return { buf, w, h };
}

function makeSyntheticChecker1024() {
  const w = 1024, h = 1024;
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const c = (Math.floor(x / 128) + Math.floor(y / 128)) % 2 === 0 ? 240 : 20;
      buf[idx] = c;
      buf[idx + 1] = Math.floor(x / 4) & 255;
      buf[idx + 2] = Math.floor(y / 4) & 255;
      buf[idx + 3] = 255;
    }
  }
  return { buf, w, h };
}

function makeSyntheticNonSquare320x240() {
  const w = 320, h = 240;
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      buf[idx] = (x * 3) & 255;
      buf[idx + 1] = (y * 3) & 255;
      buf[idx + 2] = 128;
      buf[idx + 3] = 255;
    }
  }
  return { buf, w, h };
}

test(`ThreatExchange (${THREATEXCHANGE_COMMIT.slice(0, 8)}) exact parity: 256x256 high-frequency stripes`, () => {
  const { buf, w, h } = makeSynthetic256Stripes();
  const res = computePdqFromRgba(buf, w, h);
  assert.equal(res.hashHex, "d555aaaa7faaaaaa7faaaaaa7faaaaaa7faa802a7fea80007fea80007fea8000");
  assert.equal(res.quality, 100);
  assert.equal(res.algorithmVersion, PDQ_ALGORITHM_VERSION);
});

test("deterministic repeated execution across square, non-square, geometric, and smooth patterns", () => {
  for (const gen of [
    makeSynthetic512Shapes,
    makeSynthetic256Stripes,
    makeSynthetic512Smooth,
    makeSyntheticChecker1024,
    makeSyntheticNonSquare320x240,
  ]) {
    const a = gen();
    const b = gen();
    const r1 = computePdqFromRgba(a.buf, a.w, a.h);
    const r2 = computePdqFromRgba(b.buf, b.w, b.h);
    assert.match(r1.hashHex, /^[0-9a-f]{64}$/);
    assert.equal(r1.hashHex, r2.hashHex);
    assert.equal(hammingDistanceHex(r1.hashHex, r2.hashHex), 0);
  }
});

test("smooth degenerate gradient reports quality=0", () => {
  const { buf, w, h } = makeSynthetic512Smooth();
  const res = computePdqFromRgba(buf, w, h);
  assert.equal(res.quality, 0);
});

test("invalid input handling rejects malformed buffers and dimensions", () => {
  assert.throws(() => computePdqFromRgba(null, 100, 100), TypeError);
  assert.throws(() => computePdqFromRgba(new Uint8ClampedArray(100), 10, 10), RangeError);
  assert.throws(() => computePdqFromRgba(new Uint8ClampedArray(16 * 16 * 4), 16, 16), RangeError);
  assert.throws(() => computePdqFromRgba(new Uint8ClampedArray(100), 64, 64), RangeError);
  assert.throws(() => computePdqFromRgba(new Uint8ClampedArray(64 * 64 * 4), NaN, 64), TypeError);
  assert.throws(() => hammingDistanceHex("abcd", "abcd"), TypeError);
});

test("oversized file and oversized pixel-dimension rejection (decompression bomb guard)", async () => {
  const oversizedBlob = { size: DEFAULT_MAX_FILE_BYTES + 1 };
  await assert.rejects(() => hashImageFileInBrowser(oversizedBlob), /exceeds limit/);

  const dummyRgba = new Uint8ClampedArray(16);
  assert.throws(
    () => computePdqFromRgba(dummyRgba, 3000, 3000, { maxPixels: DEFAULT_MAX_PIXELS }),
    /exceeds limit/
  );
});

test("best-effort buffer zeroing clears input buffer when zeroInputBuffer is enabled", () => {
  const { buf, w, h } = makeSynthetic256Stripes();
  assert.equal(buf.some((v) => v !== 0), true);
  computePdqFromRgba(buf, w, h, { zeroInputBuffer: true });
  assert.equal(buf.every((v) => v === 0), true);
});

test("no-network behavior: PDQ computation makes zero fetch calls", () => {
  const originalFetch = globalThis.fetch;
  let networkCalled = false;
  globalThis.fetch = () => {
    networkCalled = true;
    throw new Error("Network access is forbidden");
  };
  try {
    const { buf, w, h } = makeSyntheticNonSquare320x240();
    const res = computePdqFromRgba(buf, w, h);
    assert.match(res.hashHex, /^[0-9a-f]{64}$/);
    assert.equal(networkCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("worker failure, timeout, and OffscreenCanvas/ImageBitmap cleanup with mocked browser globals", async () => {
  const origCreateImageBitmap = globalThis.createImageBitmap;
  const origOffscreenCanvas = globalThis.OffscreenCanvas;

  let bitmapClosed = false;
  let canvasReset = false;
  let terminated = false;

  globalThis.createImageBitmap = async () => ({
    width: 64,
    height: 64,
    close() {
      bitmapClosed = true;
    },
  });
  globalThis.OffscreenCanvas = class {
    constructor(w, h) {
      this._w = w;
      this._h = h;
    }
    set width(v) {
      this._w = v;
      if (v === 0) canvasReset = true;
    }
    get width() { return this._w; }
    set height(v) { this._h = v; }
    get height() { return this._h; }
    getContext() {
      return {
        drawImage() {},
        clearRect() {},
        getImageData: () => ({ data: new Uint8ClampedArray(64 * 64 * 4) }),
      };
    }
  };

  try {
    const fakeFile = { size: 1024 };

    await assert.rejects(
      () =>
        hashImageFileInBrowser(fakeFile, {
          workerFactory: () => ({
            postMessage() {
              setTimeout(() => this.onerror?.({ message: "Simulated worker crash" }), 5);
            },
            terminate() {
              terminated = true;
            },
          }),
        }),
      /Simulated worker crash/
    );
    assert.equal(bitmapClosed, true);
    assert.equal(canvasReset, true);
    assert.equal(terminated, true);

    terminated = false;
    await assert.rejects(
      () =>
        hashImageFileInBrowser(fakeFile, {
          timeoutMs: 20,
          workerFactory: () => ({
            postMessage() {},
            terminate() {
              terminated = true;
            },
          }),
        }),
      /timed out/
    );
    assert.equal(terminated, true);
  } finally {
    globalThis.createImageBitmap = origCreateImageBitmap;
    globalThis.OffscreenCanvas = origOffscreenCanvas;
  }
});
