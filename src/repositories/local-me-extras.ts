import { z } from "zod";

/** 「我」頁的小東西，只存在這台裝置：讀過哪幾篇學手沖、手邊的手沖壺和秤。 */
const LEARNED_KEY = "cupmaster:learned";
const GEAR_KEY = "cupmaster:gear-extra";
type Port = Pick<Storage, "getItem" | "setItem">;
const port = (storage?: Port): Port | null => storage ?? (typeof window === "undefined" ? null : window.localStorage);

const learnedSchema = z.array(z.string().min(1).max(40)).max(40);
export const gearExtraSchema = z.object({ kettle: z.string().min(1).max(80).optional(), scale: z.string().min(1).max(80).optional() });
export type GearExtra = z.infer<typeof gearExtraSchema>;

export function readLearned(storage?: Port): string[] {
  try { const raw = port(storage)?.getItem(LEARNED_KEY); return raw ? learnedSchema.parse(JSON.parse(raw)) : []; } catch { return []; }
}
export function markLearned(key: string, storage?: Port): void {
  try { const list = readLearned(storage); if (!list.includes(key)) port(storage)?.setItem(LEARNED_KEY, JSON.stringify([...list, key])); } catch { /* 存不了就算了，不影響閱讀 */ }
}
export function readGearExtra(storage?: Port): GearExtra {
  try { const raw = port(storage)?.getItem(GEAR_KEY); return raw ? gearExtraSchema.parse(JSON.parse(raw)) : {}; } catch { return {}; }
}
export function saveGearExtra(value: GearExtra, storage?: Port): boolean {
  try { port(storage)?.setItem(GEAR_KEY, JSON.stringify(gearExtraSchema.parse(value))); return true; } catch { return false; }
}

/** 設定裡的小開關，只存在這台裝置。沒設過就是預設（開）。 */
const PREFS_KEY = "cupmaster:prefs";
export const mePrefsSchema = z.object({
  coolReminder: z.boolean().optional(),
  /** 沖的時候開鏡頭；關掉就只看步驟和計時，沖的時候還是可以再打開。 */
  camera: z.boolean().optional(),
  /** 用講的提醒（注到幾克、等幾秒）。 */
  voice: z.boolean().optional(),
  /** 每到一段輕輕震一下（支援的手機才有）。 */
  haptic: z.boolean().optional(),
});
export type MePrefs = z.infer<typeof mePrefsSchema>;
export function readPrefs(storage?: Port): MePrefs {
  try { const raw = port(storage)?.getItem(PREFS_KEY); return raw ? mePrefsSchema.parse(JSON.parse(raw)) : {}; } catch { return {}; }
}
export function savePrefs(value: MePrefs, storage?: Port): boolean {
  try { port(storage)?.setItem(PREFS_KEY, JSON.stringify(mePrefsSchema.parse(value))); return true; } catch { return false; }
}
