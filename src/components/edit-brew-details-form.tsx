"use client";
import { TopBar } from "./top-bar";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Brew, BrewRecordDetailsInput } from "@/domain";
import { brewRecordDetailsInputSchema } from "@/domain";
import { BrewService, type BrewDomainErrorCode } from "@/application/brew-service";
import { isFreeBrew } from "@/domain/free-brew";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import "./bean-editor.css";
import { LineChevron } from "./line-chevron";

type State = { status: "loading" } | { status: "missing"; message: string } | { status: "blocked" } | { status: "ready"; brew: Brew };
type Key = "beanName" | "roaster" | "origin" | "variety" | "process" | "roastLevel" | "roastDate" | "dripper" | "grinder" | "grinderSetting" | "kettle" | "filter" | "grindSize" | "method" | "actualDose" | "actualWater" | "actualTemperature" | "notes";
type Fields = Record<Key, string>;
const empty: Fields = { beanName: "", roaster: "", origin: "", variety: "", process: "", roastLevel: "", roastDate: "", dripper: "", grinder: "", grinderSetting: "", kettle: "", filter: "", grindSize: "", method: "", actualDose: "", actualWater: "", actualTemperature: "", notes: "" };
const LABEL: Record<Key, string> = { beanName: "豆子", roaster: "烘豆商", origin: "產地", variety: "品種", process: "處理法", roastLevel: "烘焙度", roastDate: "烘焙日", dripper: "濾杯", grinder: "磨豆機", grinderSetting: "刻度", kettle: "手沖壺", filter: "濾紙", grindSize: "粗細", method: "怎麼沖", actualDose: "粉（g）", actualWater: "水（g）", actualTemperature: "水溫（°C）", notes: "筆記" };
const NUMERIC = new Set<Key>(["actualDose", "actualWater", "actualTemperature"]);
const ERRORS: Partial<Record<BrewDomainErrorCode, string>> = { brew_not_found: "找不到這一杯。", invalid_execution_status: "沖完之後才能補這杯的紀錄。", invalid_record_details: "有幾欄要再看一下。", persistence_failed: "沒有存成功，請確認瀏覽器允許儲存後再試一次。" };
const numberOrNull = (value: string) => value.trim() === "" ? null : Number(value);
const PATH: Record<string, Key> = { "bean.roastDate": "roastDate", actualDoseGrams: "actualDose", actualWaterGrams: "actualWater", actualTemperatureCelsius: "actualTemperature", notes: "notes" };

/** 編輯這一杯（原型風格，和「加一包豆子」同一套欄位樣式）：補實際量到的數字、豆子和器材。沒量就空著，不拿配方的數字頂替。 */
export function EditBrewDetailsForm({ brewId }: { brewId: string }) {
  const router = useRouter(), lock = useRef(false);
  const [state, setState] = useState<State>({ status: "loading" }), [fields, setFields] = useState<Fields>(empty), [targets, setTargets] = useState<Partial<Record<Key, string>>>({});
  const [more, setMore] = useState(false), [fieldErrors, setFieldErrors] = useState<Partial<Record<Key, string>>>({}), [error, setError] = useState<string>(), [saving, setSaving] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const result = new BrewService(new LocalBrewRepository()).getBrewRecordDetails(brewId);
      if (!result.ok) { setState({ status: "missing", message: ERRORS[result.code] ?? result.message }); return; }
      if (result.brew.executionStatus !== "completed") { setState({ status: "blocked" }); return; }
      const d = result.value, s = result.brew.recipeSnapshot;
      setFields({ ...empty, beanName: d?.bean?.name ?? s.bean?.name ?? "", roaster: d?.bean?.roaster ?? "", origin: d?.bean?.origin ?? "", variety: d?.bean?.variety ?? "", process: d?.bean?.process ?? "", roastLevel: d?.bean?.roastLevel ?? "", roastDate: d?.bean?.roastDate ?? "", grindSize: d?.equipment?.grindSize ?? "", method: d?.pouring?.method ?? "", dripper: d?.equipment?.dripper ?? s.dripper.value, grinder: d?.equipment?.grinder ?? s.equipment?.grinder ?? "", grinderSetting: d?.equipment?.grinderSetting ?? s.equipment?.grinderSetting ?? "", kettle: d?.equipment?.kettle ?? "", filter: d?.equipment?.filter ?? "", actualDose: d?.actualDoseGrams?.toString() ?? "", actualWater: d?.actualWaterGrams?.toString() ?? "", actualTemperature: d?.actualTemperatureCelsius?.toString() ?? "", notes: d?.notes ?? "" });
      setTargets(isFreeBrew(result.brew) ? { actualDose: "—", actualWater: "—", actualTemperature: "—" } : { actualDose: `配方 ${s.doseGrams.value}`, actualWater: `配方 ${s.totalWaterGrams.value}`, actualTemperature: `配方 ${s.temperatureCelsius.value}` });
      setState({ status: "ready", brew: result.brew });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [brewId]);

  function change(key: Key, value: string) { setFields(current => ({ ...current, [key]: value })); setFieldErrors(current => { const next = { ...current }; delete next[key]; return next; }); }
  function submit() {
    if (lock.current || state.status !== "ready") return;
    const input: BrewRecordDetailsInput = { bean: { name: fields.beanName, roaster: fields.roaster, origin: fields.origin, variety: fields.variety, process: fields.process, roastLevel: fields.roastLevel, roastDate: fields.roastDate }, equipment: { dripper: fields.dripper, grinder: fields.grinder, grinderSetting: fields.grinderSetting, kettle: fields.kettle, filter: fields.filter, grindSize: fields.grindSize }, actualDoseGrams: numberOrNull(fields.actualDose), actualWaterGrams: numberOrNull(fields.actualWater), actualTemperatureCelsius: numberOrNull(fields.actualTemperature), notes: fields.notes, pouring: { ...(fields.method.trim() && { method: fields.method.trim() }), ...(state.brew.recordDetails?.pouring?.pours && { pours: state.brew.recordDetails.pouring.pours }) } };
    const parsed = brewRecordDetailsInputSchema.safeParse(input);
    if (!parsed.success) { const next: Partial<Record<Key, string>> = {}; for (const issue of parsed.error.issues) { const path = issue.path.join("."); const key = PATH[path] ?? (path as Key); next[key] = issue.message; } setFieldErrors(next); setError("有幾欄要再看一下。"); return; }
    lock.current = true; setSaving(true);
    const result = new BrewService(new LocalBrewRepository()).upsertBrewRecordDetails(brewId, parsed.data);
    if (result.ok) router.replace(`/journal/${encodeURIComponent(brewId)}`);
    else { setError(ERRORS[result.code] ?? result.message); lock.current = false; setSaving(false); }
  }

  const back = `/journal/${encodeURIComponent(brewId)}`;
  const top = <><TopBar back={{ href: back, label: "回這一杯" }} title="編輯這一杯" /><h1 className="cm-pg-h">編輯這一杯</h1></>;
  if (state.status !== "ready") return <main className="cm-bed-page">{top}<p className="cm-bed-status" role="status">{state.status === "loading" ? "讀取中…" : state.status === "blocked" ? "沖完之後才能補這杯的紀錄。" : state.message}</p></main>;
  const field = (key: Key, className = "cm-bed-f") => <label className={className} key={key}><small>{LABEL[key]}</small>
    <input type={key === "roastDate" ? "date" : "text"} inputMode={NUMERIC.has(key) ? "decimal" : undefined} maxLength={key === "notes" ? 1000 : 120} placeholder={targets[key] ?? ""} value={fields[key]} onChange={event => change(key, event.target.value)} aria-invalid={!!fieldErrors[key]} />
    {fieldErrors[key] && <small className="cm-bed-err">{fieldErrors[key]}</small>}</label>;

  return <main className="cm-bed-page">
    {top}
    <fieldset className="cm-bed is-page" onKeyDown={event => { if (event.key === "Enter" && event.target instanceof HTMLInputElement) { event.preventDefault(); submit(); } }}>
      <legend>編輯這一杯</legend>
      <p className="cm-bed-hint">{isFreeBrew(state.brew) ? "實際量到多少就填多少；沒量的空著就好。" : "實際量到多少就填多少；沒量的空著，就照配方的數字。"}</p>
      <div className="cm-bed-pairs cm-bed-3">{field("actualDose")}{field("actualWater")}{field("actualTemperature")}</div>
      {field("notes")}
      {field("beanName")}
      <div className="cm-bed-pairs">{field("grinder")}{field("grinderSetting")}</div>
      {isFreeBrew(state.brew) && <div className="cm-bed-pairs">{field("grindSize")}{field("method")}</div>}
      <button type="button" className="cm-bed-more" aria-expanded={more} onClick={() => setMore(value => !value)}>{more ? "收起" : <>豆子和器材的其他欄<LineChevron /></>}</button>
      {more && <div className="cm-bed-pairs">{(["roaster", "origin", "process", "roastLevel", "variety", "roastDate", "dripper", "filter", "kettle"] as Key[]).map(key => field(key))}</div>}
      {error && <p className="cm-bed-err" role="alert">{error}</p>}
      <div className="cm-bed-acts"><button type="button" className="cm-bed-cancel" onClick={() => router.push(back)}>取消</button><button type="button" className="cm-bed-save" disabled={saving} onClick={submit}>{saving ? "存檔中…" : "存好了"}</button></div>
    </fieldset>
  </main>;
}
