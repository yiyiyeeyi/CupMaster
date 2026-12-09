"use client";
/**
 * 豆袋照片存在這支手機的 IndexedDB（照片太大，不放 localStorage）。
 * 每包豆子一筆：去背圖（可能沒有）＋原圖。之後開了圖片儲存空間再跟帳號同步。
 */
export type BeanPhoto = { beanId: string; cutout: Blob | null; original: Blob; updatedAt: string };
export const BEAN_PHOTO_EVENT = "cupmaster:bean-photo";
const DB = "cupmaster-media", STORE = "bean-photos";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "beanId" }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = work(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}

export async function getBeanPhoto(beanId: string): Promise<BeanPhoto | null> {
  if (typeof indexedDB === "undefined") return null;
  try { const value: unknown = await run("readonly", store => store.get(beanId)); return value && typeof value === "object" && "original" in value ? value as BeanPhoto : null; }
  catch { return null; }
}
export async function saveBeanPhoto(photo: BeanPhoto): Promise<boolean> {
  try { await run("readwrite", store => store.put(photo)); window.dispatchEvent(new CustomEvent(BEAN_PHOTO_EVENT, { detail: photo.beanId })); return true; }
  catch { return false; }
}
export async function deleteBeanPhoto(beanId: string): Promise<boolean> {
  try { await run("readwrite", store => store.delete(beanId)); window.dispatchEvent(new CustomEvent(BEAN_PHOTO_EVENT, { detail: beanId })); return true; }
  catch { return false; }
}
