"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Brew, Recipe } from "@/domain";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import "./recipe-v46.css";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;
const LEVEL = { beginner: "入門", easy: "好上手", intermediate: "中等", advanced: "進階" } as const;

/** 配方（原型 v46）：一眼看完的四個數字、每段注水、你用它沖過的杯子，最後「用這個配方沖」。 */
export function RecipeDetail({ recipe }: { recipe: Recipe }) {
  const v = recipe.currentVersion, steps = [...v.steps].sort((a, b) => a.order - b.order);
  const ratio = v.totalWaterGrams / v.doseGrams;
  const [open, setOpen] = useState(false), [mine, setMine] = useState<Brew[]>([]);
  useEffect(() => {
    const timer = setTimeout(() => { const read = new LocalBrewRepository().listJournalEntries(); setMine(read.ok ? read.value.filter(brew => brew.sourceRecipeId === recipe.id) : []); }, 0);
    return () => clearTimeout(timer);
  }, [recipe.id]);
  const pours = steps.map((step, index) => ({ id: step.id, title: step.title, grams: step.targetWaterGrams, start: steps.slice(0, index).reduce((sum, prev) => sum + (prev.durationSeconds ?? 0), 0) }));

  return <main className="cm-rc">
    <div className="cm-rc-hero" aria-hidden="true"><span>{v.dripper}</span><b>1:{Number.isInteger(ratio) ? ratio : ratio.toFixed(1)}</b></div>
    <nav className="cm-rc-tb"><Link href="/discover" aria-label="回探索">‹</Link></nav>
    <div className="cm-rc-body">
      <p className="cm-rc-k">配方 · {LEVEL[v.difficulty]}</p>
      <h1>{v.title}</h1>
      <p className="cm-rc-who">{v.author} · {v.dripper}</p>
      {v.description && <p className="cm-rc-desc">{v.description}</p>}
      <dl className="cm-rc-nums">
        <div><dt>粉</dt><dd>{v.doseGrams}<i>g</i></dd></div>
        <div><dt>水</dt><dd>{v.totalWaterGrams}<i>g</i></dd></div>
        <div><dt>水溫</dt><dd>{v.temperatureCelsius}<i>°</i></dd></div>
        <div><dt>時間</dt><dd>{clock(v.expectedTimeSeconds)}</dd></div>
      </dl>
      <button type="button" className="cm-rc-more" aria-expanded={open} onClick={() => setOpen(o => !o)}>{steps.length} 段注水 · 研磨 {v.grindDescription}<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8l5 5 5-5" /></svg></button>
      {open && <ol className="cm-rc-pl">{pours.map(pour => <li key={pour.id}><span>{clock(pour.start)}</span><i style={{ ["--w" as string]: `${Math.min(100, pour.grams / v.totalWaterGrams * 100)}%` }} /><b>{pour.grams} g</b><small>{pour.title}</small></li>)}</ol>}

      <section className="cm-rc-sec" aria-labelledby="cm-rc-mine"><h2 id="cm-rc-mine">你用這個沖過</h2>
        {mine.length ? <ul className="cm-rc-mine">{mine.slice(0, 5).map(brew => <li key={brew.id}><Link href={`/journal/${brew.id}`}><b>{brew.recordDetails?.bean?.name ?? brew.recipeSnapshot.title}</b><small>{brew.completedAt ? new Date(brew.completedAt).toLocaleDateString("zh-TW", { month: "numeric", day: "numeric" }) : ""}{brew.flavorFeedback?.freeformNotes ? ` · 「${brew.flavorFeedback.freeformNotes}」` : ""}</small></Link></li>)}</ul>
          : <p className="cm-rc-none">還沒用這個配方沖過。沖完說一句感覺，就會出現在這裡。</p>}
      </section>
    </div>
    <div className="cm-rc-fade" aria-hidden="true" />
    <Link className="cm-rc-use" href={`/recipes/${recipe.id}/prepare`}>用這個配方沖</Link>
  </main>;
}
