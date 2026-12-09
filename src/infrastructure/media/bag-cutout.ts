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
      const maskIndex = Math.min(confidence.height - 1, Math.floor(y / scaleY)) * confidence.width + Math.min(confidence.width - 1, Math.floor(x / scaleX));
      pixels.data[(y * source.width + x) * 4 + 3] = alpha[maskIndex];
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

/** 原圖另存一份 JPEG（長邊 1600）。 */
export async function compressOriginal(image: HTMLImageElement | ImageBitmap): Promise<Blob | null> {
  return toBlob(drawScaled(image, ORIGINAL_LONG_EDGE), "image/jpeg", 0.82);
}
