# `packages/hashing` — Browser-Side Meta PDQ Feasibility Prototype

Isolated research prototype (`TASK 002`) evaluating Meta ThreatExchange PDQ perceptual hashing in the browser using **synthetic test images only**.

## Structure

- `src/pdq.mjs` — Pure-JS reference implementation of Meta PDQ (BT.601 luma, 2-pass Jarosz filter, 64x64→16x16 2D DCT, median quantization, gradient quality score) with input bounds and buffer zeroing.
- `src/pdq.worker.mjs` — Isolated Web Worker entrypoint (`connect-src 'none'` compatible; zero network calls; zeros transferred RGBA buffer on completion/error).
- `src/index.mjs` — Browser controller using native `createImageBitmap` + `OffscreenCanvas` decoding with file-size (`25 MiB`), pixel (`25 MP`), dimension (`16..10,000 px`), and worker timeout (`10 s`) limits.
- `demo/index.html`, `demo/demo.mjs` — Local synthetic-only manual browser test harness.
- `tests/pdq.test.mjs` — Automated Node test suite (`npm test`).
- `scripts/run-benchmarks.mjs` — Synthetic transformation benchmark runner (`npm run bench`, requires local Python 3 + Pillow).

## WebAssembly Blocker Note

`emcc` (Emscripten), `clang`, `gcc`, and `rustc` are not installed in the current environment, so compiling Meta's `facebook/ThreatExchange` C++14 PDQ source (`pdqhashing.cpp`, `downscaling.cpp`, `torben.cpp`) to `.wasm` is documented as a toolchain blocker. Rather than substituting an unrelated hash or an unverified third-party npm WASM package, this prototype faithfully implements the Meta PDQ algorithm in isolated JS/Web Worker form. See [docs/architecture/pdq-feasibility.md](../../docs/architecture/pdq-feasibility.md).

## Dependencies & Licenses

- **Runtime npm dependencies:** `0` (uses Node built-ins and standard Web APIs only).
- **Benchmark fixture generator (dev/local only):** Python `3.13.14` with `Pillow 13.0.0` (MIT-CMU License) and `numpy 2.4.6` (BSD-3-Clause, pre-installed locally).
- **Algorithm reference:** Meta `facebook/ThreatExchange` PDQ (`BSD-3-Clause`; `CImg.h` avoided by using browser-native `createImageBitmap` / `OffscreenCanvas`).
