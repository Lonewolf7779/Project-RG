# Browser-Side Meta PDQ Feasibility Study

This document records the research findings, WebAssembly toolchain blocker, security boundaries, and empirical synthetic-image benchmark results from `TASK 002`.

---

## 1. Official Meta PDQ Investigation

- **Repository:** `facebook/ThreatExchange` (`hashing/pdq/cpp/`)
- **License:** `BSD-3-Clause` for Meta's PDQ C++14 code (`pdqhashing.cpp`, `downscaling.cpp`, `torben.cpp`). Note that `pdq/cpp/CImg.h` (used only by ThreatExchange's demo/CLI image loader) is dual-licensed under `CeCILL-C` / `CeCILL v2.0`.
- **Browser Decoding Strategy:** By using browser-native `createImageBitmap` + `OffscreenCanvas` to decode JPEG/PNG/WebP into raw RGBA pixels, Digital Shield **completely avoids** bundling `CImg.h`, `libjpeg`, or `libpng` inside WASM—reducing both licensing complexity and memory-corruption attack surface.
- **WebAssembly Compilation Blocker:** In the current local environment, `emcc` (Emscripten), `clang`, `gcc`, and `rustc` are not installed, and unverified third-party npm WASM wrappers were intentionally rejected. Rather than replacing PDQ with an unrelated algorithm, `packages/hashing` implements Meta PDQ directly in an isolated Web Worker (`src/pdq.mjs`, `src/pdq.worker.mjs`) while preserving a clean worker boundary for future Emscripten `.wasm` compilation from official ThreatExchange C++14 sources.

---

## 2. Empirical Benchmark Results (Synthetic 1024x1024 Test Image)

Executed via `node packages/hashing/scripts/run-benchmarks.mjs` on Node `v20.18.0` (Windows) using a purely synthetic geometric/gradient image generated on-the-fly with Python `Pillow 13.0.0`:

| Variant | Dimensions | Quality | Hamming Distance ( / 256) | Processing Time (ms) | Heap Delta (KB) |
| --- | --- | --- | --- | --- | --- |
| `original` | 1024x1024 | 100 | 0 | 93.8 | +660.9 |
| `exact_duplicate` | 1024x1024 | 100 | 0 | 77.1 | -335.7 |
| `resized_50pct` | 512x512 | 100 | 4 | 26.2 | +7.8 |
| `resized_200pct` | 2048x2048 | 100 | 2 | 419.0 | -573.6 |
| `jpeg_q85` | 1024x1024 | 100 | 0 | 100.8 | -99.2 |
| `jpeg_q50` | 1024x1024 | 100 | 2 | 78.1 | +4.1 |
| `jpeg_q20` | 1024x1024 | 100 | 2 | 79.8 | +3.5 |
| `brightness_plus20` | 1024x1024 | 100 | 4 | 73.6 | -388.9 |
| `brightness_minus20` | 1024x1024 | 100 | 0 | 97.4 | +3.5 |
| `small_crop_5pct` | 921x921 | 100 | 80 | 51.2 | +18.7 |
| `large_crop_30pct` | 409x409 | 100 | 134 | 16.1 | +3.5 |
| `rotate_5deg` | 1024x1024 | 100 | 68 | 138.2 | +3.5 |
| `rotate_90deg` | 1024x1024 | 100 | 120 | 146.7 | -51.0 |
| `added_border_10pct` | 1228x1228 | 100 | 124 | 252.1 | +3.5 |

*(Negative heap deltas reflect V8 garbage collection between runs. Browser Web Worker + `createImageBitmap` timing on mobile devices remains unmeasured until browser E2E testing.)*

---

## 3. Key Findings & Known Limitations

1. **Strong Robustness to Photometric & Compression Changes:** Exact duplicates (`0`), JPEG recompression down to Q20 (`0–2`), resizing (`2–4`), and ±20% brightness shifts (`0–4`) all stay well within standard PDQ match thresholds (typically <= 31 bits).
2. **Known Geometric Fragility:** Single-hash PDQ is sensitive to cropping (`80–134` bits), 5°–90° rotation (`68–120` bits), and added borders (`124` bits). Matching 90°/180°/270° rotations and flips requires computing Meta PDQ's **8 dihedral variants** in Phase 2, and border/crop evasion cannot be solved by single-image PDQ alone.
3. **Browser Compatibility & Safety Limits:** Requires `Web Worker`, `createImageBitmap`, and `OffscreenCanvas` (supported in modern Chrome, Edge, Firefox, and Safari). Prototype enforces `25 MiB` file cap, `25 MP` / `10,000 px` dimension caps, `10 s` worker timeout, and explicit `.fill(0)` buffer zeroing.
4. **Malicious-File Handling:** Relying on browser-native image decoding isolates decoding inside the browser's sandboxed image pipeline, though malformed files can still trigger tab/worker OOM if OS memory is constrained.
5. **No Automated Decisions / No Upload:** Hashing runs strictly locally, makes zero network calls, and never performs automatic moderation or upload prevention across unrelated websites.
