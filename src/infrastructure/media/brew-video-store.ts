"use client";
import { openMediaDb, runMedia } from "./media-db";

/**
 * 這杯的錄影：開著鏡頭沖的時候，從按「開始」錄到沖完，存在這支手機的 IndexedDB。
 * 不上傳。存到手機相簿（分享表單裡的「儲存影片」或下載）由使用者自己按；
 * 這裡的這一份過 KEEP_DAYS 天就自動刪掉，免得占滿手機空間。
 */
export type BrewVideo = { brewId: string; video: Blob; mimeType: string; recordedAt: string; durationSeconds: number };
export const BREW_VIDEO_EVENT = "cupmaster:brew-video";
export const KEEP_DAYS = 7;
const STORE = "brew-videos";
const DAY_MS = 86_400_000;

/** iPhone Safari 錄 mp4；Android Chrome 新版也能錄 mp4，舊版退到 webm。都不支援就不錄。 */
export function pickVideoMimeType(isSupported: (type: string) => boolean): string | null {
  const candidates = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  for (const type of candidates) { try { if (isSupported(type)) return type; } catch { /* 有些瀏覽器問了會丟錯，當作不支援 */ } }
  return null;
}
export function videoExpiresAt(recordedAt: string, days = KEEP_DAYS): Date { return new Date(Date.parse(recordedAt) + days * DAY_MS); }
export function isVideoExpired(recordedAt: string, now: Date, days = KEEP_DAYS): boolean {
  const at = Date.parse(recordedAt);
  return Number.isNaN(at) || at + days * DAY_MS <= now.getTime();
}
/** 存到手機時的檔名，例如 CupMaster-2026-12-18-0815.mp4。用錄影當地時間。 */
export function videoFileName(recordedAt: string, mimeType: string): string {
  const d = new Date(recordedAt), two = (n: number) => String(n).padStart(2, "0");
  const stamp = Number.isNaN(d.getTime()) ? "cup" : `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}`;
  return `CupMaster-${stamp}.${mimeType.includes("webm") ? "webm" : "mp4"}`;
}

function readVideo(value: unknown): BrewVideo | null {
  if (!value || typeof value !== "object") return null;
  if (!("brewId" in value) || typeof value.brewId !== "string" || !("video" in value) || !(value.video instanceof Blob)) return null;
  return {
    brewId: value.brewId, video: value.video,
    mimeType: "mimeType" in value && typeof value.mimeType === "string" ? value.mimeType : value.video.type,
    recordedAt: "recordedAt" in value && typeof value.recordedAt === "string" ? value.recordedAt : "",
    durationSeconds: "durationSeconds" in value && typeof value.durationSeconds === "number" ? value.durationSeconds : 0,
  };
}

export async function getBrewVideo(brewId: string, now = new Date()): Promise<BrewVideo | null> {
  if (typeof indexedDB === "undefined") return null;
  try {
    const video = readVideo(await runMedia<unknown>(STORE, "readonly", store => store.get(brewId)));
    return video && !isVideoExpired(video.recordedAt, now) ? video : null;
  } catch { return null; }
}
export async function saveBrewVideo(video: BrewVideo): Promise<boolean> {
  try { await runMedia(STORE, "readwrite", store => store.put(video)); window.dispatchEvent(new CustomEvent(BREW_VIDEO_EVENT, { detail: video.brewId })); return true; }
  catch { return false; }
}
export async function deleteBrewVideo(brewId: string): Promise<boolean> {
  try { await runMedia(STORE, "readwrite", store => store.delete(brewId)); window.dispatchEvent(new CustomEvent(BREW_VIDEO_EVENT, { detail: brewId })); return true; }
  catch { return false; }
}

/** 刪掉放超過 KEEP_DAYS 天的錄影。回傳刪了幾支。 */
export async function pruneExpiredBrewVideos(now = new Date()): Promise<number> {
  if (typeof indexedDB === "undefined") return 0;
  let db: IDBDatabase;
  try { db = await openMediaDb(); } catch { return 0; }
  try {
    return await new Promise<number>(resolve => {
      let removed = 0;
      const tx = db.transaction(STORE, "readwrite");
      const request = tx.objectStore(STORE).openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        const value: unknown = cursor.value;
        const recordedAt = value && typeof value === "object" && "recordedAt" in value && typeof value.recordedAt === "string" ? value.recordedAt : "";
        if (isVideoExpired(recordedAt, now)) { cursor.delete(); removed += 1; }
        cursor.continue();
      };
      tx.oncomplete = () => resolve(removed);
      tx.onerror = () => resolve(removed);
      tx.onabort = () => resolve(removed);
    });
  } finally { db.close(); }
}

/** 存到手機：能用分享表單（iPhone 會有「儲存影片」）就用，不行就直接下載。使用者取消分享不算失敗。 */
export async function saveVideoToDevice(video: BrewVideo): Promise<"shared" | "downloaded" | "cancelled" | "failed"> {
  const file = new File([video.video], videoFileName(video.recordedAt, video.mimeType), { type: video.mimeType.split(";")[0] });
  try {
    if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file] });
      return "shared";
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
  }
  try {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url; link.download = file.name; link.rel = "noopener";
    document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return "downloaded";
  } catch { return "failed"; }
}
