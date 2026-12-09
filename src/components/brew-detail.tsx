"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Brew } from "@/domain";
import { quickTasteWordsFrom } from "@/domain/quick-tasting";
import { journalTimeOfDay } from "@/domain/journal-week";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { BeanBag } from "./bean-bag";
import { useCupSharing } from "./share-cup-toggle";
import { cupCopy as copy } from "./cup-copy";
import "./cup-v46.css";

type State = { status: "loading" } | { status: "ready"; brew: Brew; notice?: string } | { status: "missing"; message: string };
const Arrow = () => <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.4 10.6 8 6 12.6" /></svg>;

/** 日誌裡自己的一杯（原型 v46 lib.js openCup，mine）：封面、豆子 × 配方、喝起來的話、這杯用的、分享這一杯。 */
export function BrewDetail({ brewId, justCompleted = false }: { brewId: string; justCompleted?: boolean }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const sharing = useCupSharing(brewId);
  useEffect(() => {
    const timer = setTimeout(() => {
      const result = new LocalBrewRepository().getById(brewId);
      setState(result.value ? { status: "ready", brew: result.value, notice: result.ok ? result.notice : result.message } : { status: "missing", message: result.ok ? copy.missing : result.message });
    }, 0);
    return () => clearTimeout(timer);
  }, [brewId]);

  const back = <Link href="/journal" className="cm-cup-bk" aria-label="回日誌"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.6 4.2C10.4 6.3 8.4 8.2 6.6 10c1.9 1.8 3.9 3.8 6 5.9" /></svg></Link>;
  if (state.status === "loading") return <main className="cm-cup"><div className="cm-cup-tb">{back}</div><p className="cm-cup-status" role="status">{copy.loading}</p></main>;
  if (state.status === "missing") return <main className="cm-cup"><div className="cm-cup-tb">{back}</div><div className="cm-cup-status"><h1>{copy.missing}</h1><p>{state.message}</p></div></main>;

  const { brew } = state, s = brew.recipeSnapshot, d = brew.recordDetails, f = brew.flavorFeedback;
  const bean = d?.bean?.name ?? s.bean?.name ?? brew.brewPlan.beanMetadata?.name ?? null;
  const words = quickTasteWordsFrom(f), said = f?.freeformNotes?.trim();
  const done = new Date(brew.completedAt ?? brew.updatedAt);
  const dose = d?.actualDoseGrams ?? s.doseGrams.value, water = d?.actualWaterGrams ?? s.totalWaterGrams.value;
  const ratio = dose ? Number((water / dose).toFixed(1)) : null;
  const when = `${done.getMonth() + 1}.${String(done.getDate()).padStart(2, "0")} ${journalTimeOfDay(done)}`;
  const recipeHref = brew.sourceRecipeId.startsWith("shared-") ? `/cups/${encodeURIComponent(brew.sourceRecipeId.slice(7))}` : `/recipes/${encodeURIComponent(brew.sourceRecipeId)}`;
  const author = s.author ?? null;

  return <main className={`cm-cup${justCompleted ? " is-fresh" : ""}`}>
    <div className="cm-cup-tb">{back}</div>
    {state.notice && <p className="cm-cup-notice" role="status">{state.notice}</p>}

    <div className="cm-cup-cov" aria-hidden="true"><BeanBag beanId={brew.beanId} name={bean ?? ""} className="cm-cup-still" /></div>

    <p className="cm-cup-k">{bean ? `${bean} × ${s.title}` : s.title}</p>
    <h1 className="cm-cup-qt">
      {words.length || said ? <>{!!words.length && <>喝起來<b>{words.join("、")}</b>。</>}{!!words.length && said && <br />}{said}</> : "今天就安安靜靜地喝完了。"}
    </h1>
    <p className="cm-cup-wh">{words.length > 1 ? `${words.join("、")} · ` : ""}你 · {when}</p>

    <section className="cm-cup-sec" aria-labelledby="cm-cup-used">
      <h2 id="cm-cup-used">這杯用的</h2>
      {brew.beanId
        ? <Link className="cm-cup-lk" href={`/beans/${encodeURIComponent(brew.beanId)}`}><span className="im"><BeanBag beanId={brew.beanId} name={bean ?? ""} /></span><small>豆子</small><b>{bean ?? "這包豆子"}</b><Arrow /></Link>
        : <div className="cm-cup-lk"><span className="im"><BeanBag name="" /></span><small>豆子</small><b>{bean ?? "沒有記錄豆子"}</b></div>}
      <Link className="cm-cup-lk" href={recipeHref}><span className="im tx">{ratio ? `1:${ratio}` : "—"}</span><small>配方{author ? ` · ${author}` : ""}</small><b>{s.title}</b><Arrow /></Link>
    </section>
    <p className="cm-cup-cnt" role="status">{sharing.note ?? (sharing.shared ? "這杯也放到「大家在沖」了。" : "這杯只有你看得到。分享出去，大家會在「大家在沖」看到豆子、配方和你說的話。")}</p>

    {brew.recordStatus === "saved" && <><div className="cm-cup-fade" aria-hidden="true" />
      <button type="button" className="cm-cup-use" disabled={sharing.busy || !sharing.ready} onClick={() => void sharing.toggle()}>{sharing.shared ? "不分享了" : "分享這一杯"}</button></>}
  </main>;
}
