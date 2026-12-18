"use client";
import { useRef, useState } from "react";
import { brewRecordDetailsInputSchema, formatDuration } from "@/domain";
import { BrewService } from "@/application/brew-service";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";

type Key = "dose" | "water" | "temperature";
/** `first`：空白時第一次按加減出現的數字，之後自己調；不按就一直是空白。 */
const ROWS: { key: Key; label: string; unit: string; step: number; first: number; min: number; max: number }[] = [
  { key: "dose", label: "粉", unit: "g", step: .5, first: 15, min: .5, max: 100 },
  { key: "water", label: "水", unit: "g", step: 5, first: 240, min: 5, max: 2000 },
  { key: "temperature", label: "水溫", unit: "°", step: 1, first: 92, min: 20, max: 110 },
];
const FIELD: Record<string, string> = { actualDoseGrams: "粉", actualWaterGrams: "水", actualTemperatureCelsius: "水溫" };

/** 沖完補數字：沒填的留白（之後顯示「—」），不猜、不拿別的數字頂替。 */
export function FreeBrewAmounts({ brewId, seconds, onDone }: { brewId: string; seconds: number; onDone: () => void }) {
  const [values, setValues] = useState<Record<Key, string>>({ dose: "", water: "", temperature: "" }), [grind, setGrind] = useState("");
  const [error, setError] = useState<string | null>(null), lock = useRef(false);
  const set = (key: Key, value: string) => { setError(null); setValues(current => ({ ...current, [key]: value })); };
  function nudge(row: (typeof ROWS)[number], direction: 1 | -1) {
    const current = Number(values[row.key]);
    if (!values[row.key].trim() || !Number.isFinite(current)) { set(row.key, String(row.first)); return; }
    set(row.key, String(Number(Math.min(row.max, Math.max(row.min, current + direction * row.step)).toFixed(1))));
  }
  function save() {
    if (lock.current) return;
    const numberOf = (key: Key) => values[key].trim() ? Number(values[key].replace(",", ".")) : null;
    const dose = numberOf("dose"), water = numberOf("water"), temperature = numberOf("temperature"), setting = grind.trim();
    if (dose === null && water === null && temperature === null && !setting) { onDone(); return; }
    const parsed = brewRecordDetailsInputSchema.safeParse({ actualDoseGrams: dose, actualWaterGrams: water, actualTemperatureCelsius: temperature, ...(setting && { equipment: { grinderSetting: setting } }) });
    if (!parsed.success) { setError(`${FIELD[String(parsed.error.issues[0]?.path[0])] ?? "研磨"}要再看一下。`); return; }
    lock.current = true;
    const result = new BrewService(new LocalBrewRepository()).upsertBrewRecordDetails(brewId, parsed.data);
    lock.current = false;
    if (result.ok) onDone(); else setError("沒有存成功，請再按一次。");
  }
  return <div className="cm-free-am">
    <div className="cm-free-am-t"><small>沖了</small><b>{formatDuration(seconds)}</b></div>
    <form className="cm-free-sheet" aria-labelledby="cm-free-h" onSubmit={event => { event.preventDefault(); save(); }}>
      <h2 id="cm-free-h">這杯用了多少？</h2>
      {ROWS.map(row => <div className="cm-free-row" key={row.key}>
        <label htmlFor={`cm-free-${row.key}`}>{row.label}</label>
        <button type="button" aria-label={`${row.label}少一點`} onClick={() => nudge(row, -1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10h10" /></svg></button>
        <span className="v"><input id={`cm-free-${row.key}`} inputMode="decimal" autoComplete="off" maxLength={6} placeholder="—" value={values[row.key]} onChange={event => set(row.key, event.target.value)} /><i>{row.unit}</i></span>
        <button type="button" aria-label={`${row.label}多一點`} onClick={() => nudge(row, 1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 5v10M5 10h10" /></svg></button>
      </div>)}
      <div className="cm-free-row"><label htmlFor="cm-free-grind">研磨</label><input id="cm-free-grind" className="g" autoComplete="off" maxLength={120} placeholder="刻度" value={grind} onChange={event => setGrind(event.target.value)} /></div>
      {error && <p className="cm-free-err" role="alert">{error}</p>}
      <button type="submit" className="cm-free-go">下一步：喝一口</button>
      <button type="button" className="cm-free-later" onClick={onDone}>之後再補</button>
    </form>
  </div>;
}
