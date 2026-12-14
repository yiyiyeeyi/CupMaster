"use client";
/**
 * 豆袋去背：在手機上跑 MediaPipe Interactive Segmenter（Apache-2.0），照片不上傳。
 * 以畫面中心當提示點（拍的時候豆袋在框中間）。第一次用才下載模型（約 6MB）和執行檔，之後由瀏覽器快取。
 * 失敗或不支援就回 null，呼叫端改用原圖。
 */
const VERSION = "1.3.0";
const WASM_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite";
export const CUTOUT_LONG_EDGE = 1024;
export const ORIGINAL_LONG_EDGE = 1600;

type Segmenter = import("@mediapipe/tasks-vision").InteractiveSegmenterLegacy;
let segmenter: Promise<Segmenter> | null = null;

function loadSegmenter(): Promise<Segmenter> {
  segmenter ??= (async () => {
    const { FilesetResolver, InteractiveSegmenterLegacy } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
    return InteractiveSegmenterLegacy.createFromOptions(fileset, { baseOptions: { modelAssetPath: MODEL_URL }, outputCategoryMask: false, outputConfidenceMasks: true });
  })().catch(error => { segmenter = null; throw error; });
  return segmenter;
}

/** 依長邊縮小，畫到 canvas。 */
export function drawScaled(image: CanvasImageSource & { width: number; height: number }, longEdge: number): HTMLCanvasElement {
  const scale = Math.min(1, longEdge / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** 前景機率轉成 alpha（邊緣柔一點），並回傳有內容的範圍。純函式，方便測試。 */
export function maskToAlpha(confidence: Float32Array, width: number, height: number, low = 0.35, high = 0.65): { alpha: Uint8ClampedArray; box: { x: number; y: number; w: number; h: number } | null } {
  const alpha = new Uint8ClampedArray(width * height);
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const index = y * width + x, value = confidence[index] ?? 0;
    const a = value <= low ? 0 : value >= high ? 255 : Math.round((value - low) / (high - low) * 255);
    alpha[index] = a;
    if (a > 24) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  return { alpha, box: maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } };
}

/** 一張 canvas 轉 Blob。 */
export function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality));
}

/** 去背：回傳透明底、裁到豆袋大小的 PNG；豆袋太小或太大（多半是抓錯）就當失敗。 */
export async function cutOutBag(image: HTMLImageElement | ImageBitmap): Promise<Blob | null> {
  try {
    const source = drawScaled(image, CUTOUT_LONG_EDGE), model = await loadSegmenter();
    const confidence = await new Promise<{ data: Float32Array; width: number; height: number } | null>(resolve => {
      model.segment(source, { keypoint: { x: 0.5, y: 0.5 } }, result => {
        const mask = result.confidenceMasks?.[0];
        resolve(mask ? { data: mask.getAsFloat32Array().slice(), width: mask.width, height: mask.height } : null);
      });
    });
    if (!confidence) return null;
    const { alpha, box } = maskToAlpha(confidence.data, confidence.width, confidence.height);
    if (!box) return null;
    const area = (box.w * box.h) / (confidence.width * confidence.height);
    if (area < 0.04 || area > 0.97) return null;
    const scaleX = source.width / confidence.width, scaleY = source.height / confidence.height;
    const context = source.getContext("2d");
    if (!context) return null;
    const pixels = context.getImageData(0, 0, source.width, source.height);
    for (let y = 0; y < source.height; y++) for (let x = 0; x < source.width; x++) {
      pixels.data[(y * source.width + x) * 4 + 3] = sampleAlpha(alpha, confidence.width, confidence.height, (x + 0.5) / scaleX - 0.5, (y + 0.5) / scaleY - 0.5);
    }
    context.putImageData(pixels, 0, 0);
    const pad = 8, x = Math.max(0, Math.floor(box.x * scaleX) - pad), y = Math.max(0, Math.floor(box.y * scaleY) - pad);
    const w = Math.min(source.width - x, Math.ceil(box.w * scaleX) + pad * 2), h = Math.min(source.height - y, Math.ceil(box.h * scaleY) + pad * 2);
    const cropped = document.createElement("canvas"); cropped.width = w; cropped.height = h;
    cropped.getContext("2d")?.drawImage(source, x, y, w, h, 0, 0, w, h);
    return toBlob(cropped, "image/png");
  } catch {
    return null;
  }
}

/** 遮罩放大時用雙線性內插取值，邊緣不會變成一格一格的鋸齒。純函式。 */
export function sampleAlpha(alpha: Uint8ClampedArray, width: number, height: number, fx: number, fy: number): number {
  const x0 = Math.max(0, Math.min(width - 1, Math.floor(fx))), y0 = Math.max(0, Math.min(height - 1, Math.floor(fy)));
  const x1 = Math.min(width - 1, x0 + 1), y1 = Math.min(height - 1, y0 + 1);
  const tx = Math.max(0, Math.min(1, fx - x0)), ty = Math.max(0, Math.min(1, fy - y0));
  const top = alpha[y0 * width + x0] * (1 - tx) + alpha[y0 * width + x1] * tx;
  const bottom = alpha[y1 * width + x0] * (1 - tx) + alpha[y1 * width + x1] * tx;
  return Math.round(top * (1 - ty) + bottom * ty);
}

/**
 * 已經去好背的圖（例如 iPhone 相簿長按「拷貝主體」存成的透明圖）：四周大多是透明的就直接用，
 * 只裁到有內容的範圍，不再丟給模型重做一次。不是透明圖就回 null。
 */
export async function keepTransparent(image: HTMLImageElement | ImageBitmap): Promise<Blob | null> {
  const canvas = drawScaled(image, CUTOUT_LONG_EDGE), context = canvas.getContext("2d");
  if (!context) return null;
  const { width, height } = canvas, data = context.getImageData(0, 0, width, height).data;
  let edge = 0, clear = 0;
  const at = (x: number, y: number) => data[(y * width + x) * 4 + 3];
  for (let x = 0; x < width; x += 4) { edge += 2; if (at(x, 0) < 16) clear++; if (at(x, height - 1) < 16) clear++; }
  for (let y = 0; y < height; y += 4) { edge += 2; if (at(0, y) < 16) clear++; if (at(width - 1, y) < 16) clear++; }
  if (clear / edge < 0.6) return null;
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (at(x, y) > 16) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  if (maxX < 0) return null;
  const pad = 8, x = Math.max(0, minX - pad), y = Math.max(0, minY - pad), w = Math.min(width - x, maxX - minX + 1 + pad * 2), h = Math.min(height - y, maxY - minY + 1 + pad * 2);
  const cropped = document.createElement("canvas"); cropped.width = w; cropped.height = h;
  cropped.getContext("2d")?.drawImage(canvas, x, y, w, h, 0, 0, w, h);
  return toBlob(cropped, "image/png");
}

/** 原圖另存一份 JPEG（長邊 1600）。 */
export async function compressOriginal(image: HTMLImageElement | ImageBitmap): Promise<Blob | null> {
  const canvas = drawScaled(image, ORIGINAL_LONG_EDGE), flat = document.createElement("canvas");
  flat.width = canvas.width; flat.height = canvas.height;
  const context = flat.getContext("2d");
  if (!context) return toBlob(canvas, "image/jpeg", 0.82);
  // 透明的地方鋪白，不然存成 JPEG 會變黑
  context.fillStyle = "#fff"; context.fillRect(0, 0, flat.width, flat.height); context.drawImage(canvas, 0, 0);
  return toBlob(flat, "image/jpeg", 0.82);
}
