"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Recipe, RecipeDifficulty } from "@/domain";
import { sortRecipesForExperience } from "@/domain/recipe-utils";
import { beginnerRecipe } from "@/application/quick-preparation";
import { beanDisplayName } from "@/domain/beans";
import { LocalBeanRepository } from "@/repositories/local-bean-repository";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { LEARN_TOPICS, LearnIcon } from "./learn-topics";
import { PaperBag } from "./paper-bag";
import { useDiscoveryPreferences } from "./discovery-preferences-provider";
import "./discover-v46.css";

const LEVEL: Record<RecipeDifficulty, string> = { beginner: "入門", easy: "好上手", intermediate: "中等", advanced: "進階" };
const WEEK = "日一二三四五六";
const ratio = (recipe: Recipe) => { const v = recipe.currentVersion; const r = v.totalWaterGrams / v.doseGrams; return `1:${Number.isInteger(r) ? r : r.toFixed(1)}`; };
const minutes = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

type Shelf = { id: string; name: string }[];
/** 探索（原型 v46 D 版）：今天的一句話、豆架挑一包、經典配方、第一次手沖、學手沖。 */
export function DiscoverContent({ recipes }: { recipes: Recipe[] }) {
  const { value } = useDiscoveryPreferences();
  const sorted = useMemo(() => {
    if (value.experienceLevel) return sortRecipesForExperience(recipes, value.experienceLevel);
    const first = beginnerRecipe(recipes);
    return first ? [first, ...recipes.filter(recipe => recipe.id !== first.id)] : recipes;
  }, [recipes, value.experienceLevel]);
  const [today, setToday] = useState<{ meta: string; greet: [string, string] } | null>(null);
  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [query, setQuery] = useState(""), [searching, setSearching] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      const now = new Date(), hour = now.getHours();
      const brews = new LocalBrewRepository().listJournalEntries();
      const brewed = brews.ok && brews.value.some(brew => brew.completedAt && new Date(brew.completedAt).toDateString() === now.toDateString());
      const greet: [string, string] = brewed ? ["今天沖過了，", "再來一杯？"] : hour < 11 ? ["早安，", "今天沖哪一支？"] : hour < 18 ? ["今天還沒沖，", "來一杯？"] : ["晚一點的話，", "沖淡一點的？"];
      setToday({ meta: `週${WEEK[now.getDay()]} ${String(now.getMonth() + 1).padStart(2, "0")}.${String(now.getDate()).padStart(2, "0")}`, greet });
      const beans = new LocalBeanRepository().read();
      setShelf(beans.ok ? beans.value.beans.filter(bean => !bean.deletedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4).map(bean => ({ id: bean.id, name: beanDisplayName(bean) })) : []);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const q = query.trim().toLowerCase();
  const foundRecipes = q ? sorted.filter(recipe => { const v = recipe.currentVersion; return `${v.title} ${v.author} ${v.dripper} ${v.description}`.toLowerCase().includes(q); }) : [];
  const foundTopics = q ? LEARN_TOPICS.filter(topic => `${topic.title}${topic.hint}`.includes(query.trim())) : [];
  const row = (recipe: Recipe) => { const v = recipe.currentVersion; return <li key={recipe.id}><Link href={`/recipes/${recipe.id}`}>
    <span className="cm-dc-tn">{ratio(recipe)}</span><b>{v.title}</b><small>{v.author} · {v.dripper} · {ratio(recipe)}</small><em>{LEVEL[v.difficulty]}<i>{minutes(v.expectedTimeSeconds)}</i></em>
  </Link></li>; };

  return <main className="cm-dc">
    <header className="cm-dc-top"><span className="cm-dc-brand">CupMaster</span>
      <button type="button" aria-label="搜尋" aria-expanded={searching} onClick={() => { setSearching(open => !open); setQuery(""); }}><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.6" /><path d="M13.2 13.2 17 17" /></svg></button>
    </header>
    {searching && <label className="cm-dc-srch"><span className="cm-sr">找配方或學手沖</span><input autoFocus type="search" enterKeyHint="search" placeholder="找配方、濾杯、問題" value={query} onChange={event => setQuery(event.target.value)} /></label>}

    {q ? <section className="cm-dc-res" aria-live="polite">
      {foundRecipes.length > 0 && <><h2>配方</h2><ul className="cm-dc-rl">{foundRecipes.map(row)}</ul></>}
      {foundTopics.length > 0 && <><h2>學手沖</h2><ul className="cm-dc-lg">{foundTopics.map(topic => <li key={topic.key}><Link href={`/learn/${topic.key}`}><LearnIcon name={topic.key} /><span>{topic.title}<small>{topic.hint}</small></span></Link></li>)}</ul></>}
      {!foundRecipes.length && !foundTopics.length && <p className="cm-dc-none">找不到「{query.trim()}」。換個說法試試，例如「V60」或「水溫」。</p>}
    </section> : <>
      <p className="cm-dc-meta">{today?.meta ?? " "}</p>
      <h1 className="cm-dc-h">{today ? <>{today.greet[0]}<br />{today.greet[1]}</> : " "}</h1>

      <section className="cm-dc-shelf" aria-label="從豆櫃挑一包">
        {shelf && shelf.length > 0 && <><span className="cm-dc-pk" aria-hidden="true">pick one</span><svg className="cm-dc-ar" viewBox="0 0 54 40" aria-hidden="true"><path d="M50 4C40 14 28 22 8 32M8 32l9-1.6M8 32l3.6-8.4" /></svg></>}
        <ul className="cm-dc-bags">{shelf?.map(bean => <li key={bean.id}><Link href={`/brew/prepare?beanId=${encodeURIComponent(bean.id)}&returnTo=%2Fdiscover`} aria-label={`沖「${bean.name}」`}><PaperBag name={bean.name} /></Link></li>)}
          {shelf && shelf.length === 0 && <li className="cm-dc-nobag"><Link href="/beans/new"><PaperBag name="＋" /></Link><span>豆櫃還是空的。<Link href="/beans/new">放一包進來</Link>，或<Link href="/brew/prepare">直接沖</Link>。</span></li>}
        </ul>
        <svg className="cm-dc-plank" viewBox="0 0 340 16" preserveAspectRatio="none" aria-hidden="true"><path d="M0 5C40 3.6 90 6 140 4.4S240 3 300 5.2 336 4 340 5V12C300 13.4 250 11 190 12.6S80 13.6 40 11.8 6 12.6 0 12Z" /></svg>
        <Link className="cm-dc-all" href="/collection">豆櫃 ›</Link>
      </section>

      <section className="cm-dc-sec" aria-labelledby="cm-dc-classic"><div className="cm-dc-sh"><h2 id="cm-dc-classic">經典配方</h2></div>
        <ul className="cm-dc-rl">{sorted.map(row)}</ul></section>

      <Link className="cm-dc-first" href="/learn/first"><LearnIcon name="first" /><span><b>第一次手沖？</b><small>從這裡開始，五分鐘看懂</small></span><em aria-hidden="true">start here</em></Link>

      <section className="cm-dc-sec" aria-labelledby="cm-dc-learn"><div className="cm-dc-sh"><h2 id="cm-dc-learn">學手沖</h2></div>
        <ul className="cm-dc-lg">{LEARN_TOPICS.map(topic => <li key={topic.key}><Link href={`/learn/${topic.key}`}><LearnIcon name={topic.key} /><span>{topic.title}<small>{topic.hint}</small></span></Link></li>)}</ul></section>
    </>}
  </main>;
}
