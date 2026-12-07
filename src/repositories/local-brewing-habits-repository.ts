import { z } from "zod";
import { brewingHabitsSchema, type BrewingHabits } from "@/domain/brewing-habits";

export const BREWING_HABITS_KEY = "cupmaster:brewing-habits";
const envelope = z.object({ version: z.literal(1), data: brewingHabitsSchema });
type Port = Pick<Storage, "getItem" | "setItem">;
export type BrewingHabitsResult<T> = { ok: true; value: T } | { ok: false; message: string };

/** Local-first 沖煮習慣. A damaged entry is left in place and reads as unavailable, never as empty. */
export class LocalBrewingHabitsRepository {
  constructor(private readonly storage?: Port) {}
  private port() { const port = this.storage ?? (typeof window === "undefined" ? null : window.localStorage); if (!port) throw Error("storage"); return port; }
  load(): BrewingHabitsResult<BrewingHabits | null> {
    try { const raw = this.port().getItem(BREWING_HABITS_KEY); return { ok: true, value: raw ? envelope.parse(JSON.parse(raw)).data : null }; }
    catch { return { ok: false, message: "無法讀取沖煮習慣，原資料已保留；仍可照食譜沖煮。" }; }
  }
  save(value: BrewingHabits): BrewingHabitsResult<BrewingHabits> {
    try {
      const data = envelope.parse({ version: 1, data: value });
      this.port().setItem(BREWING_HABITS_KEY, JSON.stringify(data));
      return { ok: true, value: data.data };
    } catch { return { ok: false, message: "沖煮習慣未能保存，請重試；不影響沖煮。" }; }
  }
}
