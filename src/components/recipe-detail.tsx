"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Brew, Recipe } from "@/domain";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { LocalSavedRecipeRepository } from "@/repositories/local-saved-recipe-repository";
import { CupPicture } from "./cup-picture";
import "./recipe-v46.css";
import { cupTasteWords } from "@/domain/cup-tasting";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;

/** 配方頁（原型 v46 lib.js openCups({r})）：配方、四個數字、每段注水，下面是用這個配方沖過的杯子，最後「用這個配方沖」。 */
export function RecipeDetail({ recipe }: { recipe: Recipe }) {
  const v = recipe.currentVersion, steps = [...v.steps].sort((a, b) => a.order - b.order);
  const [open, setOpen] = useState(false), [mine, setMine] = useState<Brew[]>([]), [saved, setSaved] = useState(false), [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => { setSaved(new LocalSavedRecipeRepository().has(recipe.id)); const read = new LocalBrewRepository().listJournalEntries(); setMine(read.ok ? read.value.filter(brew => brew.sourceRecipeId === recipe.id) : []); }, 0);
    return () => clearTimeout(timer);
  }, [recipe.id]);
  const pours = steps.map((step, index) => ({ id: step.id, grams: step.targetWaterGrams, start: steps.slice(0, index).reduce((sum, prev) => sum + (prev.durationSeconds ?? 0), 0) }));
  const counts = new Map<string, number>();
  for (const brew of mine) for (const word of cupTasteWords(brew.flavorFeedback)) counts.set(word, (counts.get(word) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([word]) => `「${word}」`).join("");

  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(null), 1800); return () => clearTimeout(timer); }, [toast]);
  function toggleSave() {
    const repo = new LocalSavedRecipeRepository(), result = saved ? repo.remove(recipe.id) : repo.save({ recipeId: recipe.id, title: v.title, byline: `${v.author} · ${v.dripper}` });
    if (result.ok) { setSaved(!saved); setToast(saved ? "已取消" : "已存起來"); } else setToast(result.message);
  }

  return <main className="cm-rc">
    <nav className="cm-rc-tb"><Link href="/discover" aria-label="回探索"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.6 4.2C10.4 6.3 8.4 8.2 6.6 10c1.9 1.8 3.9 3.8 6 5.9" /></svg></Link>
      <button type="button" className={saved ? "sv on" : "sv"} aria-pressed={saved} aria-label="存起來" onClick={toggleSave}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.4 3.4h9.2v13.4L10 13.2l-4.6 3.6z" /></svg></button></nav>
    {toast && <p className="cm-rc-toast" role="status">{toast}</p>}
    <div className="cm-rc-hd">
      <p className="k">配方</p>
      <h1>{v.title}</h1>
      <p className="who">{v.author} · {v.dripper}</p>
      <dl className="nums">
        <div><dt>粉</dt><dd>{v.doseGrams}<i>g</i></dd></div>
        <div><dt>水</dt><dd>{v.totalWaterGrams}<i>g</i></dd></div>
        <div><dt>水溫</dt><dd>{v.temperatureCelsius}<i>°</i></dd></div>
        <div><dt>時間</dt><dd>{clock(v.expectedTimeSeconds)}</dd></div>
      </dl>
      <button type="button" className={open ? "more on" : "more"} aria-expanded={open} onClick={() => setOpen(o => !o)}>{steps.length} 段注水 · 研磨 {v.grindDescription}<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.6 4.6 6 8l3.4-3.4" /></svg></button>
      <div className={open ? "pls on" : "pls"}><div><div className="pl">{pours.map(pour => <span key={pour.id} className="pr"><span>{clock(pour.start)}</span><i style={{ ["--w" as string]: `${Math.min(100, pour.grams / v.totalWaterGrams * 100)}%` }} /><b>{pour.grams} g</b></span>)}</div></div></div>
    </div>

    {mine.length ? <>
      <p className="cm-rc-sum"><b>{mine.length}</b> 杯{top ? ` · 最常說${top}` : ""}</p>
      <div className="cm-rc-grid">{mine.slice(0, 12).map(brew => { const words = cupTasteWords(brew.flavorFeedback); const bean = brew.recordDetails?.bean?.name ?? brew.recipeSnapshot.bean?.name ?? null; return <Link key={brew.id} className="cm-rc-card" href={`/journal/${encodeURIComponent(brew.id)}`}>
        <span className="cp" aria-hidden="true"><CupPicture brewId={brew.id} beanId={brew.beanId} bean={bean ?? ""} stillClass="still" /></span>
        <b>{words.length ? `喝起來${words.join("、")}` : brew.flavorFeedback?.freeformNotes || "安安靜靜地喝完了"}</b>
        <small>{bean ?? "沒有記錄豆子"}</small>
      </Link>; })}</div>
    </> : <p className="cm-rc-none">還沒有人用這個配方沖過。你沖完選一個感覺，就會出現在這裡。</p>}

    <div className="cm-rc-fade" aria-hidden="true" />
    <Link className="cm-rc-use" href={`/recipes/${encodeURIComponent(recipe.id)}/prepare`}>用這個配方沖</Link>
    <Link className="cm-rc-fork" href={`/me/recipes/new?from=${encodeURIComponent(recipe.id)}`}>改成我的配方 ›</Link>
  </main>;
}
