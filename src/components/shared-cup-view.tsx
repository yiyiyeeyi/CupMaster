"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { SharedCupDetail } from "@/domain/shared-cup";
import { LocalSavedCupRepository } from "@/repositories/local-saved-cup-repository";
import { BeanBag } from "./bean-bag";
import { loadSharedCup } from "./shared-cup-loader";
import "./cup-v46.css";

const Arrow = () => <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.4 10.6 8 6 12.6" /></svg>;
const Back = () => <Link href="/discover" className="cm-cup-bk" aria-label="回探索"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.6 4.2C10.4 6.3 8.4 8.2 6.6 10c1.9 1.8 3.9 3.8 6 5.9" /></svg></Link>;

/** 別人公開的一杯（原型 v46 lib.js openCup，不是自己的）：封面、豆子 × 配方、他說的話、這杯用的，右上角存起來，「照著沖一杯」。 */
export function SharedCupView({ cupId }: { cupId: string }) {
  const [state, setState] = useState<{ status: "loading" } | { status: "missing" } | { status: "ready"; detail: SharedCupDetail; fromSaved: boolean }>({ status: "loading" });
  const [saved, setSaved] = useState(false), [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void loadSharedCup(cupId).then(result => { if (!alive) return; setState(result ? { status: "ready", ...result } : { status: "missing" }); setSaved(!!new LocalSavedCupRepository().get(cupId)); });
    return () => { alive = false; };
  }, [cupId]);

  if (state.status !== "ready") return <main className="cm-cup"><div className="cm-cup-tb"><Back /></div><p className="cm-cup-status" role="status">{state.status === "loading" ? "讀取中…" : "這杯已經不公開了。"}</p></main>;
  const { cup, recipe } = state.detail;
  const ratio = Number((recipe.totalWaterGrams / recipe.doseGrams).toFixed(1));
  const day = cup.brewedAt ? new Date(cup.brewedAt) : null;
  function toggleSave() {
    if (state.status !== "ready") return;
    const repo = new LocalSavedCupRepository(), result = saved ? repo.remove(cupId) : repo.save(state.detail);
    if (result.ok) { setSaved(!saved); setNote(saved ? "已取消" : "已存起來，在「我」找得到。"); } else setNote(result.message);
  }

  return <main className="cm-cup">
    <div className="cm-cup-tb is-split"><Back /><button type="button" className={saved ? "cm-cup-bk cm-cup-sv on" : "cm-cup-bk cm-cup-sv"} aria-pressed={saved} aria-label="存起來" onClick={toggleSave}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.4 3.4h9.2v13.4L10 13.2l-4.6 3.6z" /></svg></button></div>
    <div className="cm-cup-cov" aria-hidden="true"><BeanBag name={cup.beanName ?? ""} className="cm-cup-still" /></div>

    <p className="cm-cup-k">{cup.beanName ? `${cup.beanName} × ${recipe.title}` : recipe.title}</p>
    <h1 className="cm-cup-qt">
      {cup.tasteWords.length || cup.words ? <>{!!cup.tasteWords.length && <>喝起來<b>{cup.tasteWords.join("、")}</b>。</>}{!!cup.tasteWords.length && cup.words && <br />}{cup.words}</> : "安安靜靜地喝完了。"}
    </h1>
    <p className="cm-cup-wh">{cup.nickname}{day ? ` · ${day.getMonth() + 1}.${String(day.getDate()).padStart(2, "0")}` : ""}{state.fromSaved ? " · 你存起來的版本" : ""}</p>

    <section className="cm-cup-sec" aria-labelledby="cm-cup-used">
      <h2 id="cm-cup-used">這杯用的</h2>
      <div className="cm-cup-lk"><span className="im"><BeanBag name="" /></span><small>豆子</small><b>{cup.beanName ?? "沒有記錄豆子"}</b></div>
      {cup.sourceRecipeId && !cup.sourceRecipeId.startsWith("shared-")
        ? <Link className="cm-cup-lk" href={`/recipes/${encodeURIComponent(cup.sourceRecipeId)}`}><span className="im tx">1:{ratio}</span><small>配方 · {cup.nickname}</small><b>{recipe.title}</b><Arrow /></Link>
        : <div className="cm-cup-lk"><span className="im tx">1:{ratio}</span><small>配方 · {cup.nickname}</small><b>{recipe.title}</b></div>}
    </section>
    <p className="cm-cup-cnt" role="status">{note ?? `照著沖會換成「${recipe.title}」，豆子用你今天的。`}</p>

    <div className="cm-cup-fade" aria-hidden="true" />
    <Link className="cm-cup-use" href={`/brew/prepare?sharedCup=${encodeURIComponent(cupId)}&returnTo=${encodeURIComponent(`/cups/${cupId}`)}`}>照著沖一杯</Link>
  </main>;
}
