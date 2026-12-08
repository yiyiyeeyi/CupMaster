"use client";
import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Brew, QuickPrepareInput } from "@/domain";
import { BrewService } from "@/application/brew-service";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { Stepper } from "../../design/base-ui/components/Stepper";
import { TextField } from "../../design/base-ui/components/Field";
import { Button } from "../../design/base-ui/components/Button";
import "./draft-prepare-v46.css";

type Fields = { coffeeDose: number; waterTotal: number; waterTemperature: number; dripper: string; grindSetting: string; beanName: string; equipmentNotes: string; userGoal: string };
type State = { status: "loading" } | { status: "missing" } | { status: "ready"; brew: Brew; error?: string };

function values(b: Brew): Fields {
  const s = b.recipeSnapshot;
  return { coffeeDose: s.doseGrams.value, waterTotal: s.totalWaterGrams.value, waterTemperature: s.temperatureCelsius.value, dripper: s.dripper.value, grindSetting: s.grindDescription?.value ?? "", beanName: s.bean?.name ?? "", equipmentNotes: s.equipment?.notes ?? "", userGoal: s.userGoal ?? "" };
}

/** 還沒開始的這杯：回到準備，改好再開始（原型 v46 用字與樣式）。 */
export function DraftPrepareForm({ brewId }: { brewId: string }) {
  const router = useRouter(), lock = useRef(false);
  const [defaults, setDefaults] = useState<Fields | null>(null);
  const [state, setState] = useState<State>({ status: "loading" });
  const [fields, setFields] = useState<Fields | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const read = new LocalBrewRepository().getById(brewId);
      if (!read.value) { setState({ status: "missing" }); return; }
      const initial = values(read.value); setDefaults(initial); setFields(initial); setState({ status: "ready", brew: read.value });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [brewId]);

  if (state.status === "loading" || (state.status === "ready" && !fields)) return <main className="cm-draft"><p role="status" className="cm-draft-sub">正在讀取這杯…</p></main>;
  if (state.status === "missing" || !fields) return <main className="cm-draft"><h1 className="cm-draft-title">找不到這杯</h1><Link className="cm-draft-link" href="/brew/prepare">回到準備 →</Link></main>;
  const brew = state.brew;
  if (brew.executionStatus !== "not_started") return <main className="cm-draft"><h1 className="cm-draft-title">{brew.executionStatus === "completed" ? "這杯已經沖完了" : "這杯已經開始了"}</h1>
    <Link className="cm-draft-link" href={brew.executionStatus === "completed" ? `/journal/${encodeURIComponent(brew.id)}` : `/brew/${encodeURIComponent(brew.id)}`}>{brew.executionStatus === "completed" ? "看這一杯 →" : "回去繼續沖 →"}</Link></main>;

  const set = <K extends keyof Fields>(key: K, value: Fields[K]) => setFields(current => current && { ...current, [key]: value });
  const changed = defaults !== null && (["coffeeDose", "waterTotal", "waterTemperature", "dripper", "grindSetting"] as const).some(key => fields[key] !== defaults[key]);
  const reset = () => { const base = defaults; if (base) setFields(current => current && { ...current, coffeeDose: base.coffeeDose, waterTotal: base.waterTotal, waterTemperature: base.waterTemperature, dripper: base.dripper, grindSetting: base.grindSetting }); };
  function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current || !fields) return;
    lock.current = true;
    const input: QuickPrepareInput = { recipeVersionId: String(brew.recipeSnapshot.sourceRecipeVersion ?? 1), ...fields };
    const result = new BrewService(new LocalBrewRepository()).confirmDraftPrepare(brew.id, input);
    if (result.ok) router.push(`/brew/${encodeURIComponent(brew.id)}`);
    else { setState({ status: "ready", brew: result.latest ?? brew, error: result.message }); lock.current = false; }
  }
  const ratio = fields.coffeeDose > 0 ? (fields.waterTotal / fields.coffeeDose).toFixed(1) : "—";

  return <main className="cm-draft">
    <header className="cm-draft-top">
      <Link href="/brew/prepare" className="cm-draft-icon" aria-label="回到準備"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5" /></svg></Link>
    </header>
    <p className="cm-draft-sub">這杯還沒開始</p>
    <h1 className="cm-draft-title">{brew.recipeSnapshot.title}</h1>
    <p className="cm-draft-sub">改好就再開始一次，剛剛那段不會記下來。</p>
    <form onSubmit={submit} className="cm-draft-form">
      {state.error && <p role="alert" className="cm-draft-error">{state.error}</p>}
      <section className="cm-draft-sec" aria-labelledby="cm-draft-ratio">
        <div className="cm-draft-h"><h2 id="cm-draft-ratio">粉水比</h2><span>1:{ratio}</span></div>
        <div className="cm-draft-row"><span>粉</span><Stepper label="粉量" unit="g" value={fields.coffeeDose} min={1} max={100} step={0.5} onValueChange={value => value !== null && set("coffeeDose", value)} /></div>
        <div className="cm-draft-row"><span>水</span><Stepper label="水量" unit="g" value={fields.waterTotal} min={10} max={2000} step={5} onValueChange={value => value !== null && set("waterTotal", value)} /></div>
        <div className="cm-draft-row"><span>水溫</span><Stepper label="水溫" unit="°C" value={fields.waterTemperature} min={60} max={100} step={1} onValueChange={value => value !== null && set("waterTemperature", value)} /></div>
        {changed && <button type="button" className="cm-draft-link" onClick={reset}>改回這杯原本的數字</button>}
      </section>
      <section className="cm-draft-sec">
        <TextField label="濾杯" value={fields.dripper} maxLength={80} onChange={event => set("dripper", event.currentTarget.value)} />
        <TextField label="研磨" value={fields.grindSetting} maxLength={100} onChange={event => set("grindSetting", event.currentTarget.value)} />
        <TextField label="豆子" value={fields.beanName} maxLength={100} onChange={event => set("beanName", event.currentTarget.value)} />
        <TextField label="這杯想要" value={fields.userGoal} maxLength={120} onChange={event => set("userGoal", event.currentTarget.value)} />
        <TextField label="器材備註" value={fields.equipmentNotes} maxLength={300} onChange={event => set("equipmentNotes", event.currentTarget.value)} />
      </section>
      <div className="cm-draft-cta"><Button type="submit" block>再開始 →</Button></div>
    </form>
  </main>;
}
