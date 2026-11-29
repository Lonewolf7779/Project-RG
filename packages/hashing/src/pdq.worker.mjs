import { computePdqFromRgba } from "./pdq.mjs";

/**
 * Isolated Web Worker entrypoint for browser-side PDQ hashing.
 * Makes zero network requests and zeros received pixel buffers after hashing.
 */
self.onmessage = (event) => {
  const msg = event?.data;
  if (!msg || typeof msg !== "object" || msg.type !== "HASH_RGBA") {
    self.postMessage({
      id: msg?.id ?? null,
      ok: false,
      error: "Invalid worker message.",
    });
    return;
  }

  const { id, rgbaBuffer, width, height, maxPixels, maxDimension } = msg;
  const rgbaBytes = rgbaBuffer instanceof ArrayBuffer ? new Uint8ClampedArray(rgbaBuffer) : null;

  try {
    if (!rgbaBytes) {
      throw new TypeError("Expected transferable ArrayBuffer for RGBA pixels.");
    }
    const result = computePdqFromRgba(rgbaBytes, width, height, {
      zeroInputBuffer: true,
      maxPixels,
      maxDimension,
    });
    self.postMessage({ id, ok: true, result });
  } catch (err) {
    if (rgbaBytes) {
      rgbaBytes.fill(0);
    }
    self.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : "Worker hashing failed.",
    });
  }
};
