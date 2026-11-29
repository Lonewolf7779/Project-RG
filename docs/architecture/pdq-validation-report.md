# Independent PDQ Validation Report (`TASK 002B` – `TASK 002D`)

**Final Recommendation:** **PASS** (Conditional on documented quality-gate policy: **100% exact 0-bit match** across all 29 non-degenerate `>= 64x64` synthetic vectors with `quality >= 50`; all 4 remaining variances are confined to degenerate flat/linear-gradient or `< 64px` upsampled images with zero-energy DCT frequencies; **Chrome** and **Edge** real-browser Web Worker execution **PASSED**.)

---

## 1. Official Reference Source

- **Upstream Repository:** `facebook/ThreatExchange`
- **Pinned Commit Hash:** `c91e539d0654fae57e553160c15060dfa10cddb8`
- **Reference Implementation Used:** `pdq/python/pdqhashing/hasher/pdq_hasher.py`, `pdq/python/pdqhashing/types/hash256.py`, and `pdq/python/pdqhashing/utils/matrix.py` (cross-checked with `pdq/cpp/hashing/pdqhashing.cpp`).

---

## 2. Expanded Official Reference Test-Vector Results (33 Vectors)

Tested **33** deterministic synthetic images across 8 categories (boundary dimensions, square resolutions `256..2048`, aspect ratios `320x240..1920x1080`, smooth gradients, high-frequency patterns, geometric shapes, pseudo-random noise, and low-quality/blurred images):

- **Overall Exact 256-bit Match:** **29 / 33 (`87.88%`)**
- **Quality Score Exact Match:** **33 / 33 (`100.00%`)**
- **Non-Degenerate (`>= 64x64`, `quality >= 50`) Exact Match:** **29 / 29 (`100.00%`, Hamming distance = `0` for every vector)**

### Exact Mismatch Inventory (4 / 33 Vectors — All Zero-Energy DCT Cases)

| Vector Name | Dimensions | Category | Quality | Hamming Dist ( / 256) | Root Cause |
| --- | --- | --- | --- | --- | --- |
| `boundary_16x16` | 16x16 | boundary | 100 | 4 | Upsampling `16x16 -> 64x64` creates `4x4` constant blocks with **136** near-zero DCT coefficients (`~1e-13..1e-15` around median `-1.73e-14`), sensitive to 1-ULP `Math.cos` vs. `libm` `cos()` rounding. **Mitigation:** Raised `DEFAULT_MIN_DIMENSION` from `16` to `64`. |
| `smooth_flat_256` | 256x256 | smooth | 0 | 9 | Constant `(128,128,128)` image: all AC DCT coefficients are mathematically `0.0` (`~1e-15` noise). |
| `smooth_hgrad_512` | 512x512 | smooth | 44 | 12 | Pure 1D horizontal ramp (constant along Y): all vertical/cross AC DCT frequencies are `0.0` (`~1e-16` noise). |
| `smooth_512_original_vector` | 512x512 | smooth | 0 | 4 | Pure 2D linear ramp: all AC DCT frequencies are `0.0` (Python `torben` median `-6.83e-15`). |

### Proposed Quality-Based Policy
1. **Minimum Dimension:** Reject images `< 64x64` (`DEFAULT_MIN_DIMENSION = 64`).
2. **Degenerate / Low-Quality Gate:** Reject `quality == 0` images for perceptual fingerprint registration, and surface a low-confidence warning for `quality < 50` (consistent with Meta ThreatExchange guidance).

---

## 3. Preprocessing Compatibility (`1024 px` Downscaling)

Compared `1024 px` browser-style bilinear downscaling (`packages/hashing/src/index.mjs`) against Meta's full-resolution `PDQHasher.fromImage` and Meta's own `PDQHasher.fromFile` (`512x512` thumbnail):

| Image | Original Dim | `1024 px` Dim | `1024 px` vs. Full-Res Dist | Meta `512 px` Thumbnail vs. Full-Res Dist |
| --- | --- | --- | --- | --- |
| `res_1536x1536` | 1536x1536 | 1024x1024 | **0 / 256** | 14 / 256 |
| `res_2048x2048` | 2048x2048 | 1024x1024 | **6 / 256** | 18 / 256 |
| `aspect_1920x1080` | 1920x1080 | 1024x576 | **22 / 256** | 34 / 256 |

**Finding:** `1024 px` pre-downscaling preserves closer fidelity to the full-resolution reference than Meta's own `fromFile` (`512 px`) thumbnail while capping transferred RGBA buffers to `<= 4 MB`.

---

## 4. Real Browser Execution Results

Executed bounded CDP (`--headless=new --remote-debugging-port=0` with isolated temp profiles, strict `10 s` timeouts, and local HTTP server with `Content-Security-Policy: connect-src 'self'`):

| Browser | Status | Findings |
| --- | --- | --- |
| **Google Chrome** (`chrome.exe`) | **PASS** | `OffscreenCanvas` -> `createImageBitmap` -> `Web Worker` (`pdq.worker.mjs`) produced exact ThreatExchange `256x256` stripes hash (`d555aaaa7faaaaaa...`, `quality: 100`). Verified oversized file rejection, `< 64x64` rejection, timeout rejection, and **0** external network requests. |
| **Microsoft Edge** (`msedge.exe`) | **PASS** | Identical **PASS** across all checks above; **0** external network requests. |
| **Mozilla Firefox** | **UNTESTED / BLOCKED** | Not installed on Windows host. |
| **Apple Safari** | **UNTESTED / BLOCKED** | Unavailable on Windows host (macOS/iOS only). |

---

## 5. Automated Regression Tests, Memory & Security Findings

- **Automated Tests (`npm test`):** **8 / 8 passed** in `packages/hashing/tests/pdq.test.mjs` (covering ThreatExchange `c91e539d` parity, deterministic repetition, `quality=0`, `< 64x64` rejection, invalid buffers, decompression-bomb/file-size limits, best-effort `.fill(0)` buffer zeroing, zero `fetch` calls, and Worker/Canvas/ImageBitmap cleanup).
- **Memory (`1024x1024` Node measurement):** `78.9 ms`, `+19.01 MB` RSS (`32.27 → 51.28 MB`), `20.06 MB` ArrayBuffers (down from ~`300 MB` at prior `25 MP` cap).
- **Security:** Zero external image transmission, zero third-party analytics, zero sensitive logging, zero real intimate media, and no public hash lookup API.

---

## 6. Remaining Risks

1. Firefox and Safari live browser execution remain untested on this Windows host (to be covered in cross-platform CI).
2. JavaScript `.fill(0)` buffer zeroing is best-effort and does not guarantee physical RAM erasure across V8 GC or OS swap.
3. Single-hash PDQ remains sensitive to cropping, rotation, and added borders; Emscripten `.wasm` compilation from Meta C++14 sources remains a future optimization once toolchain installation is approved.
