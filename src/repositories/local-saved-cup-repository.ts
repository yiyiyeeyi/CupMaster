import { z } from "zod";
import { sharedCupDetailSchema, type SharedCupDetail } from "@/domain/shared-cup";

export const SAVED_CUPS_KEY = "cupmaster:saved-cups";
const savedCupSchema = z.object({ detail: sharedCupDetailSchema, savedAt: z.string() });
const envelope = z.object({ version: z.literal(1), cups: z.array(savedCupSchema) });
export type SavedCup = z.infer<typeof savedCupSchema>;
type Port = Pick<Storage, "getItem" | "setItem">;
export type SavedCupResult<T> = { ok: true; value: T } | { ok: false; message: string };

/**
 * 收藏別人公開的一杯：存一份在自己這裡，對方之後改了或取消公開，你收藏的還在。
 * 收藏只是記住它；要真的沖、改，才會變成你自己的一杯。
 */
export class LocalSavedCupRepository {
  constructor(private readonly storage?: Port, private readonly now = () => new Date().toISOString()) {}
  private port() { const value = this.storage ?? (typeof window !== "undefined" ? window.localStorage : null); if (!value) throw Error("storage"); return value; }
  list(): SavedCupResult<SavedCup[]> {
    try { const raw = this.port().getItem(SAVED_CUPS_KEY); return { ok: true, value: raw ? envelope.parse(JSON.parse(raw)).cups : [] }; }
    catch { return { ok: false, message: "無法讀取收藏。" }; }
  }
  get(cupId: string): SavedCup | null { const read = this.list(); return read.ok ? read.value.find(item => item.detail.cup.id === cupId) ?? null : null; }
  private write(cups: SavedCup[]): SavedCupResult<SavedCup[]> {
    try { const raw = JSON.stringify(envelope.parse({ version: 1, cups })); this.port().setItem(SAVED_CUPS_KEY, raw); return { ok: true, value: cups }; }
    catch { return { ok: false, message: "收藏沒有存成功，請再試一次。" }; }
  }
  save(detail: SharedCupDetail): SavedCupResult<SavedCup[]> {
    const read = this.list(); if (!read.ok) return read;
    return this.write([{ detail, savedAt: this.now() }, ...read.value.filter(item => item.detail.cup.id !== detail.cup.id)]);
  }
  remove(cupId: string): SavedCupResult<SavedCup[]> {
    const read = this.list(); if (!read.ok) return read;
    return this.write(read.value.filter(item => item.detail.cup.id !== cupId));
  }
}
