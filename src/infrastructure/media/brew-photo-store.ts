"use client";
import { runMedia } from "./media-db";
/**
 * 這杯的照片：沖煮時從鏡頭畫面取悶蒸那一刻（原型 v46 live.js grab），存在這支手機的 IndexedDB。
 * 只來自 App 自己的鏡頭，不從相簿上傳；沒開鏡頭就沒有，杯子顯示豆袋靜物。之後開了圖片儲存空間再同步。
 */
export type BrewPhoto = { brewId: string; image: Blob; takenAt: string };
export const BREW_PHOTO_EVENT = "cupmaster:brew-photo";
const STORE = "brew-photos";

export async function getBrewPhoto(brewId: string): Promise<BrewPhoto | null> {
  if (typeof indexedDB === "undefined") return null;
  try {
    const value: unknown = await runMedia(STORE, "readonly", store => store.get(brewId));
    return value && typeof value === "object" && "image" in value && value.image instanceof Blob && "brewId" in value && typeof value.brewId === "string"
      ? { brewId: value.brewId, image: value.image, takenAt: "takenAt" in value && typeof value.takenAt === "string" ? value.takenAt : "" } : null;
  } catch { return null; }
}
export async function saveBrewPhoto(photo: BrewPhoto): Promise<boolean> {
  try { await runMedia(STORE, "readwrite", store => store.put(photo)); window.dispatchEvent(new CustomEvent(BREW_PHOTO_EVENT, { detail: photo.brewId })); return true; }
  catch { return false; }
}
export async function deleteBrewPhoto(brewId: string): Promise<boolean> {
  try { await runMedia(STORE, "readwrite", store => store.delete(brewId)); window.dispatchEvent(new CustomEvent(BREW_PHOTO_EVENT, { detail: brewId })); return true; }
  catch { return false; }
}

/** 從鏡頭預覽取一張 4:5 的 JPEG（1200×1500），畫面偏上取（濾杯在上半）。 */
export function grabVideoFrame(video: HTMLVideoElement): Promise<Blob | null> {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return Promise.resolve(null);
  const W = 1200, H = 1500, canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext("2d");
  if (!g) return Promise.resolve(null);
  const scale = Math.max(W / vw, H / vh), w = vw * scale, h = vh * scale;
  try { g.drawImage(video, (W - w) / 2, (H - h) * .42, w, h); } catch { return Promise.resolve(null); }
  return new Promise(resolve => canvas.toBlob(blob => resolve(blob), "image/jpeg", .84));
}
