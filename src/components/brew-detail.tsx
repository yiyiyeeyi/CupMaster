"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Brew } from "@/domain";
import { LocalBeanRepository } from "@/repositories/local-bean-repository";
import { previousRatingDelta } from "@/domain/brew-ratings";
import { quickNextTry, quickTasteWordsFrom } from "@/domain/quick-tasting";
import { journalTimeOfDay } from "@/domain/journal-week";
import { BrewRating } from "./brew-rating";
import { ShareCupToggle } from "./share-cup-toggle";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { BrewParameterGrid, BrewSteps } from "./brew-sheet";
import { cupCopy as copy } from "./cup-copy";
import "./cup-v46.css";

type State = { status: "loading" } | { status: "ready"; brew: Brew; notice?: string; delta?: number } | { status: "missing"; message: string };

function Bag() {
  return <svg className="cm-cup-bag" viewBox="0 0 24 32" aria-hidden="true"><path d="M2 4 3 1.5h18L22 4l.6 26.4-3 .8-4-.6-4 .7-4-.7-4 .6-1.6-.8Z" /><rect x="7" y="12" width="10" height="9" rx=".6" /></svg>;
}
const Arrow = () => <svg className="cm-cup-arr" viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4.5 13 10l-5.5 5.5" /></svg>;

/** 日誌裡的單杯（原型 v46 的杯子頁）。 */
export function BrewDetail({ brewId, justCompleted = false }: { brewId: string; justCompleted?: boolean }) {
  const [state, setState] = useState<State>({ status: "loading" });
  useEffect(() => {
    const timer = setTimeout(() => {
      const repository = new LocalBrewRepository(), result = repository.getById(brewId), history = repository.listJournalEntries(), beans = new LocalBeanRepository().read();
      setState(result.value ? { status: "ready", brew: result.value, delta: history.ok && !history.notice ? previousRatingDelta(result.value, history.value, beans.ok ? beans.value.beans : []) : undefined, notice: result.ok ? result.notice : result.message } : { status: "missing", message: result.ok ? copy.missing : result.message });
    }, 0);
    return () => clearTimeout(timer);
  }, [brewId]);

  if (state.status === "loading") return <main className="cm-cup"><p className="cm-cup-status" role="status">{copy.loading}</p></main>;
  if (state.status === "missing") return <main className="cm-cup"><div className="cm-cup-status"><h1>{copy.missing}</h1><p>{state.message}</p><Link href="/journal">回日誌</Link></div></main>;

  const { brew } = state, s = brew.recipeSnapshot, d = brew.recordDetails, f = brew.flavorFeedback;
  const id = encodeURIComponent(brew.id);
  const bean = d?.bean?.name ?? s.bean?.name ?? brew.brewPlan.beanMetadata?.name ?? null;
  const words = quickTasteWordsFrom(f), said = f?.freeformNotes, next = quickNextTry(words);
  const done = new Date(brew.completedAt ?? brew.updatedAt);
  const dose = d?.actualDoseGrams ?? s.doseGrams.value, water = d?.actualWaterGrams ?? s.totalWaterGrams.value;
  const ratio = dose ? Number((water / dose).toFixed(1)) : null;
  const when = `${done.getMonth() + 1} 月 ${done.getDate()} 日 ${journalTimeOfDay(done)}`;

  return <main className={`cm-cup${justCompleted ? " is-fresh" : ""}`}>
    <header className="cm-cup-top">
      <Link href="/journal" className="cm-cup-icon" aria-label="回日誌"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5" /></svg></Link>
      <span />
      <Link href={`/journal/${id}/edit`} className="cm-cup-text">{copy.edit}</Link>
    </header>
    {state.notice && <p className="cm-cup-notice" role="status">{state.notice}</p>}

    <div className="cm-cup-cov" aria-hidden="true"><span>{s.title}</span><Bag /></div>

    <p className="cm-cup-k">{bean ? `${bean} × ${s.title}` : s.title}</p>
    <h1 className="cm-cup-qt">
      {words.length || said ? <>{!!words.length && <>喝起來<b>{words.join("、")}</b>。</>}{!!words.length && said && <br />}{said}</> : "今天就安安靜靜地喝完了。"}
    </h1>
    <p className="cm-cup-wh">{when}{f?.stars !== undefined || f?.overallImpression ? <> · <BrewRating feedback={f} delta={state.delta} /></> : null}</p>

    <section className="cm-cup-sec" aria-labelledby="cm-cup-used">
      <h2 id="cm-cup-used">這杯用的</h2>
      <div className="cm-cup-lk">
        <span className="cm-cup-im"><Bag /></span><span><small>豆子</small><b>{bean ?? "沒有記錄豆子"}</b></span>
      </div>
      <Link className="cm-cup-lk" href={brew.sourceRecipeId.startsWith("shared-") ? `/cups/${encodeURIComponent(brew.sourceRecipeId.slice(7))}` : `/recipes/${encodeURIComponent(brew.sourceRecipeId)}`}>
        <span className="cm-cup-im is-text">{ratio ? `1:${ratio}` : "—"}</span><span><small>配方</small><b>{s.title}</b></span><Arrow />
      </Link>
    </section>

    <section className="cm-cup-sec" aria-labelledby="cm-cup-next">
      <h2 id="cm-cup-next">下一杯</h2>
      <p className="cm-cup-next">{next.title}</p>
      <p className="cm-cup-sub">{next.detail}</p>
    </section>

    <details className="cm-cup-more">
      <summary>這杯的數字和每一段</summary>
      <BrewParameterGrid label={copy.parameters} values={{ dose, doseSource: d?.actualDoseGrams == null ? copy.target : copy.actual, water, waterSource: d?.actualWaterGrams == null ? copy.target : copy.actual, temperature: d?.actualTemperatureCelsius ?? s.temperatureCelsius.value, temperatureSource: d?.actualTemperatureCelsius == null ? copy.target : copy.actual, grind: s.grindDescription?.value ?? s.equipment?.grinderSetting, grinder: s.equipment?.grinder, seconds: brew.actualTotalTimeSeconds ?? s.expectedTimeSeconds.value, secondsSource: brew.actualTotalTimeSeconds == null ? copy.target : copy.actual, timeReference: brew.actualTotalTimeSeconds == null ? undefined : s.expectedTimeSeconds.value }} />
      {(s.roomTemperatureCelsius !== undefined || s.humidityPercent !== undefined) && <p className="cm-cup-sub">當時環境：{[s.roomTemperatureCelsius !== undefined && `室溫 ${s.roomTemperatureCelsius}°C`, s.humidityPercent !== undefined && `濕度 ${s.humidityPercent}%`].filter(Boolean).join("・")}</p>}
      <BrewSteps steps={s.steps} results={brew.stageResults} startedAt={brew.startedAt} />
      {d?.notes && <p className="cm-cup-sub">{d.notes}</p>}
    </details>

    {brew.recordStatus === "saved" && <ShareCupToggle brewId={brew.id} />}
    <nav className="cm-cup-links" aria-label="這杯還可以">
      <Link href={`/brew/${id}/complete?edit=1`}>{f ? "改這杯說的話" : "補一句這杯的味道"}<Arrow /></Link>
      <Link href={`/journal/${id}/feedback`}>{f?.stars !== undefined ? copy.editFeedback : "細一點的評分"}<Arrow /></Link>
      <Link href={`/journal/${id}/analysis`}>分析這杯<Arrow /></Link>
    </nav>

    <div className="cm-cup-cta"><Link href={`/brew/prepare?sourceBrewId=${id}`}>{copy.again} →</Link></div>
  </main>;
}
