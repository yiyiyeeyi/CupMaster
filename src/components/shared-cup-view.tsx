"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { SharedCupDetail } from "@/domain/shared-cup";
import { LocalSavedCupRepository } from "@/repositories/local-saved-cup-repository";
import { loadSharedCup } from "./shared-cup-loader";
import "./recipe-v46.css";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;

/** 別人公開的一杯：看他怎麼沖、說了什麼；可以收藏，或「用這杯沖」在自己這裡改。原本那杯不會變。 */
export function SharedCupView({ cupId }: { cupId: string }) {
  const [state, setState] = useState<{ status: "loading" } | { status: "missing" } | { status: "ready"; detail: SharedCupDetail; fromSaved: boolean }>({ status: "loading" });
  const [saved, setSaved] = useState(false), [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void loadSharedCup(cupId).then(result => { if (!alive) return; setState(result ? { status: "ready", ...result } : { status: "missing" }); setSaved(!!new LocalSavedCupRepository().get(cupId)); });
    return () => { alive = false; };
  }, [cupId]);

  if (state.status !== "ready") return <main className="cm-rc"><nav className="cm-rc-tb"><Link href="/discover" aria-label="回探索">‹</Link></nav><div className="cm-rc-body" style={{ paddingTop: 96 }}><p className="cm-rc-none" role="status">{state.status === "loading" ? "讀取中…" : "這杯已經不公開了。"}</p></div></main>;
  const { cup, recipe } = state.detail, repo = new LocalSavedCupRepository();
  const ratio = recipe.totalWaterGrams / recipe.doseGrams, grind = [cup.grinder, cup.grinderSetting].filter(Boolean).join(" ");
  function toggleSave() {
    if (state.status !== "ready") return;
    const result = saved ? repo.remove(cupId) : repo.save(state.detail);
    if (result.ok) { setSaved(!saved); setNote(saved ? "已取消收藏。" : "收藏好了，在「我」找得到。"); } else setNote(result.message);
  }
  const ordered = [...recipe.steps].sort((a, b) => a.order - b.order);
  const pours = ordered.map((step, index) => ({ ...step, start: ordered.slice(0, index).reduce((sum, prev) => sum + (prev.durationSeconds ?? 0), 0) }));

  return <main className="cm-rc">
    <div className="cm-rc-hero" aria-hidden="true"><span>{recipe.dripper}</span><b>1:{Number.isInteger(ratio) ? ratio : ratio.toFixed(1)}</b></div>
    <nav className="cm-rc-tb"><Link href="/discover" aria-label="回探索">‹</Link></nav>
    <div className="cm-rc-body">
      <p className="cm-rc-k">{cup.nickname} 沖的{cup.beanName ? ` · ${cup.beanName}` : ""}{state.fromSaved ? " · 你收藏的版本" : ""}</p>
      <h1>{recipe.title}</h1>
      {cup.words && <p className="cm-rc-desc">「{cup.words}」</p>}
      {cup.tasteWords.length > 0 && <p className="cm-rc-who">{cup.tasteWords.join("、")}</p>}
      <dl className="cm-rc-nums">
        <div><dt>粉</dt><dd>{recipe.doseGrams}<i>g</i></dd></div>
        <div><dt>水</dt><dd>{recipe.totalWaterGrams}<i>g</i></dd></div>
        <div><dt>水溫</dt><dd>{recipe.temperatureCelsius}<i>°</i></dd></div>
        <div><dt>時間</dt><dd>{clock(recipe.expectedTimeSeconds)}</dd></div>
      </dl>
      {grind && <p className="cm-rc-who">磨豆機：{grind}</p>}
      <section className="cm-rc-sec" aria-labelledby="cm-sc-pours"><h2 id="cm-sc-pours">{pours.length} 段注水</h2>
        <ol className="cm-rc-pl">{pours.map(pour => <li key={pour.id}><span>{clock(pour.start)}</span><i style={{ ["--w" as string]: `${Math.min(100, pour.targetWaterGrams / recipe.totalWaterGrams * 100)}%` }} /><b>{pour.targetWaterGrams} g</b><small>{pour.title}</small></li>)}</ol>
      </section>
      <section className="cm-rc-sec"><button type="button" className="cm-sc-save" aria-pressed={saved} onClick={toggleSave}>{saved ? "已收藏" : "收藏這杯"}</button>{note && <p className="cm-rc-none" role="status">{note}</p>}
        <p className="cm-rc-none">用這杯沖之後可以自己改，改的只會存在你的紀錄裡，{cup.nickname} 的這杯不會變。</p></section>
    </div>
    <div className="cm-rc-fade" aria-hidden="true" />
    <Link className="cm-rc-use" href={`/brew/prepare?sharedCup=${encodeURIComponent(cupId)}&returnTo=${encodeURIComponent(`/cups/${cupId}`)}`}>用這杯沖</Link>
  </main>;
}
