"use client";
/** 這支手機上的圖片資料庫（IndexedDB cupmaster-media）：豆袋照片、這杯的照片、這杯的錄影。
 *  兩個 store 共用同一個版本號，加新 store 時一起升版。 */
export const MEDIA_DB = "cupmaster-media";
const VERSION = 3;
const STORES: Record<string, string> = { "bean-photos": "beanId", "brew-photos": "brewId", "brew-videos": "brewId" };

export function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(MEDIA_DB, VERSION);
    request.onupgradeneeded = () => { for (const [name, keyPath] of Object.entries(STORES)) if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function runMedia<T>(storeName: string, mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openMediaDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = work(db.transaction(storeName, mode).objectStore(storeName));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}
