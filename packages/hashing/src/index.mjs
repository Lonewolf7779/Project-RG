import {
  computePdqFromRgba,
  hammingDistanceHex,
  DEFAULT_MAX_FILE_BYTES,
  DEFAULT_MAX_PIXELS,
  DEFAULT_MAX_DECODED_PIXELS,
  DEFAULT_MAX_DIMENSION,
  DEFAULT_MIN_DIMENSION,
  PDQ_ALGORITHM_VERSION,
} from "./pdq.mjs";

export {
  computePdqFromRgba,
  hammingDistanceHex,
  DEFAULT_MAX_FILE_BYTES,
  DEFAULT_MAX_PIXELS,
  DEFAULT_MAX_DECODED_PIXELS,
  DEFAULT_MAX_DIMENSION,
  DEFAULT_MIN_DIMENSION,
  PDQ_ALGORITHM_VERSION,
};

export const DEFAULT_WORKER_TIMEOUT_MS = 10_000;
export const DEFAULT_WORKING_MAX_EDGE = 1024;

/**
 * Browser-only helper: decodes a File/Blob using browser-native createImageBitmap
 * + OffscreenCanvas, downscales large images (<= 1024px longest edge) before
 * extracting RGBA pixels to cap mobile memory usage, transfers the buffer to an
 * isolated Web Worker, enforces file-size/dimension/timeout limits, and releases
 * ImageBitmap/OffscreenCanvas resources on exit.
 *
 * @param {File | Blob} file
 * @param {{
 *   maxFileBytes?: number,
 *   maxPixels?: number,
 *   maxDecodedPixels?: number,
 *   maxDimension?: number,
 *   workingMaxEdge?: number,
 *   timeoutMs?: number,
 *   workerFactory?: () => Worker
 * }} [options]
 */
export async function hashImageFileInBrowser(file, options = {}) {
  const maxFileBytes = options.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;
  const maxPixels = options.maxPixels ?? DEFAULT_MAX_PIXELS;
  const maxDecodedPixels = options.maxDecodedPixels ?? DEFAULT_MAX_DECODED_PIXELS;
  const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION;
  const workingMaxEdge = options.workingMaxEdge ?? DEFAULT_WORKING_MAX_EDGE;
  const timeoutMs = options.timeoutMs ?? DEFAULT_WORKER_TIMEOUT_MS;

  if (!file || typeof file.size !== "number") {
    throw new TypeError("Expected a valid File or Blob.");
  }
  if (file.size <= 0) {
    throw new RangeError("File is empty.");
  }
  if (file.size > maxFileBytes) {
    throw new RangeError(
      `File size (${file.size} bytes) exceeds limit (${maxFileBytes} bytes).`
    );
  }
  if (typeof createImageBitmap !== "function" || typeof OffscreenCanvas !== "function") {
    throw new Error("Browser-native createImageBitmap/OffscreenCanvas is required.");
  }

  let bitmap = null;
  let canvas = null;
  let rgbaBuffer = null;
  let worker = null;

  try {
    bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;

    if (
      width < DEFAULT_MIN_DIMENSION ||
      height < DEFAULT_MIN_DIMENSION ||
      width > maxDimension ||
      height > maxDimension ||
      width * height > maxDecodedPixels
    ) {
      throw new RangeError(
        `Decoded image dimensions (${width}x${height}) exceed allowed safety limits.`
      );
    }

    // Cap working dimensions to keep RGBA + luma buffers mobile-safe (~<= 12 MB total)
    let targetW = width;
    let targetH = height;
    const maxEdge = Math.max(width, height);
    if (maxEdge > workingMaxEdge) {
      const scale = workingMaxEdge / maxEdge;
      targetW = Math.max(DEFAULT_MIN_DIMENSION, Math.round(width * scale));
      targetH = Math.max(DEFAULT_MIN_DIMENSION, Math.round(height * scale));
    }

    canvas = new OffscreenCanvas(targetW, targetH);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("Unable to acquire 2D canvas context.");
    }
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    const imageData = ctx.getImageData(0, 0, targetW, targetH);
    rgbaBuffer = imageData.data.buffer;

    // Release bitmap and canvas backing immediately before worker execution
    bitmap.close();
    bitmap = null;
    ctx.clearRect(0, 0, targetW, targetH);
    canvas.width = 0;
    canvas.height = 0;
    canvas = null;

    worker = options.workerFactory
      ? options.workerFactory()
      : new Worker(new URL("./pdq.worker.mjs", import.meta.url), { type: "module" });

    const id = crypto.randomUUID();
    const result = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`PDQ worker timed out after ${timeoutMs} ms.`));
      }, timeoutMs);

      worker.onmessage = (event) => {
        if (event?.data?.id !== id) return;
        clearTimeout(timer);
        if (event.data.ok) {
          resolve(event.data.result);
        } else {
          reject(new Error(event.data.error || "PDQ worker error."));
        }
      };

      worker.onerror = (err) => {
        clearTimeout(timer);
        reject(new Error(err?.message || "PDQ worker crashed."));
      };

      worker.postMessage(
        {
          type: "HASH_RGBA",
          id,
          rgbaBuffer,
          width: targetW,
          height: targetH,
          maxPixels,
          maxDimension,
        },
        [rgbaBuffer]
      );
    });

    return result;
  } finally {
    if (bitmap && typeof bitmap.close === "function") {
      bitmap.close();
    }
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    if (worker && typeof worker.terminate === "function") {
      worker.terminate();
    }
  }
}
