/**
 * @fileoverview Runs empirical PDQ fingerprint behavior benchmarks using strictly
 * synthetic geometric/gradient images generated on-the-fly via Python Pillow.
 * Cleans up all temporary synthetic files upon completion.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { computePdqFromRgba, hammingDistanceHex } from "../src/pdq.mjs";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ds-pdq-bench-"));

const pyScript = `
import json, os, sys
from PIL import Image, ImageDraw, ImageEnhance, ImageOps

out_dir = sys.argv[1]
w, h = 1024, 1024

# Create a rich synthetic geometric + gradient image (zero real photos)
base = Image.new("RGB", (w, h))
px = base.load()
for y in range(h):
    for x in range(w):
        r = int((x / w) * 200)
        g = int((y / h) * 180)
        b = ((x // 64 + y // 64) % 2) * 140 + 40
        px[x, y] = (r, g, b)

draw = ImageDraw.Draw(base)
draw.ellipse([180, 180, 580, 580], fill=(230, 90, 40), outline=(255, 255, 255), width=8)
draw.rectangle([500, 460, 880, 860], fill=(30, 170, 210), outline=(20, 20, 20), width=10)
draw.polygon([(200, 820), (420, 620), (540, 880)], fill=(240, 220, 60))

variants = {}
def save_rgba(name, img):
    rgba = img.convert("RGBA")
    raw_path = os.path.join(out_dir, f"{name}.rgba")
    with open(raw_path, "wb") as f:
        f.write(rgba.tobytes())
    variants[name] = {"path": raw_path, "width": rgba.width, "height": rgba.height}

save_rgba("original", base)
save_rgba("exact_duplicate", base.copy())
save_rgba("resized_50pct", base.resize((512, 512), Image.Resampling.BILINEAR))
save_rgba("resized_200pct", base.resize((2048, 2048), Image.Resampling.BILINEAR))

# JPEG recompression
for q in (85, 50, 20):
    jpg_path = os.path.join(out_dir, f"q{q}.jpg")
    base.save(jpg_path, "JPEG", quality=q)
    with Image.open(jpg_path) as jimg:
        save_rgba(f"jpeg_q{q}", jimg)

# Brightness adjustments
save_rgba("brightness_plus20", ImageEnhance.Brightness(base).enhance(1.2))
save_rgba("brightness_minus20", ImageEnhance.Brightness(base).enhance(0.8))

# Small crop (5% each edge) and Large crop (30% each edge)
save_rgba("small_crop_5pct", base.crop((int(w*0.05), int(h*0.05), int(w*0.95), int(h*0.95))))
save_rgba("large_crop_30pct", base.crop((int(w*0.30), int(h*0.30), int(w*0.70), int(h*0.70))))

# Rotation
save_rgba("rotate_5deg", base.rotate(5, resample=Image.Resampling.BILINEAR))
save_rgba("rotate_90deg", base.rotate(90, expand=True))

# Added border (10% solid border)
bordered = ImageOps.expand(base, border=int(w*0.10), fill=(20, 20, 20))
save_rgba("added_border_10pct", bordered)

print(json.dumps(variants))
`;

try {
  const pyPath = path.join(tmpDir, "gen.py");
  fs.writeFileSync(pyPath, pyScript, "utf8");
  const jsonOut = execFileSync("python", [pyPath, tmpDir], { encoding: "utf8" });
  const variants = JSON.parse(jsonOut);

  const results = [];
  let baselineHash = null;

  for (const [name, info] of Object.entries(variants)) {
    const raw = fs.readFileSync(info.path);
    const rgba = new Uint8ClampedArray(raw.buffer, raw.byteOffset, raw.byteLength);
    const heapBefore = process.memoryUsage().heapUsed;
    const res = computePdqFromRgba(rgba, info.width, info.height, { zeroInputBuffer: true });
    const heapAfter = process.memoryUsage().heapUsed;

    if (name === "original") {
      baselineHash = res.hashHex;
    }
    const dist = hammingDistanceHex(baselineHash, res.hashHex);
    results.push({
      variant: name,
      dimensions: `${info.width}x${info.height}`,
      quality: res.quality,
      hammingDistance: dist,
      durationMs: res.durationMs,
      heapDeltaKb: Number(((heapAfter - heapBefore) / 1024).toFixed(1)),
      hashHex: res.hashHex,
    });
  }

  console.log(JSON.stringify(results, null, 2));
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
