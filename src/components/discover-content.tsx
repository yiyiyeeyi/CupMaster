"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import type { Recipe, RecipeDifficulty } from "@/domain";
import { sortRecipesForExperience } from "@/domain/recipe-utils";
import { beginnerRecipe } from "@/application/quick-preparation";
import { beanDisplayName } from "@/domain/beans";
import { LocalBeanRepository } from "@/repositories/local-bean-repository";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { LEARN_TOPICS, LearnIcon } from "./learn-topics";
import { PaperBag } from "./paper-bag";
import { BeanBag } from "./bean-bag";
import { useDiscoveryPreferences } from "./discovery-preferences-provider";
import { CommunityCups } from "./community-cups";
import { useBrewPhoto } from "./cup-picture";
import { cupTasteWords } from "@/domain/cup-tasting";
import "./discover-v46.css";

const LEVEL: Record<RecipeDifficulty, string> = { beginner: "入門", easy: "好上手", intermediate: "中等", advanced: "進階" };
const WEEK = "日一二三四五六";
const ratio = (recipe: Recipe) => { const v = recipe.currentVersion; const r = v.totalWaterGrams / v.doseGrams; return `1:${Number.isInteger(r) ? r : r.toFixed(1)}`; };
type RecipeStat = { cups: number; latest: string; words: Record<string, number> };
/** 自己沖過兩杯以上才說「多數說」；一杯不算多數。 */
const mostSaid = (stat: RecipeStat | undefined) => { if (!stat || stat.cups < 2) return null; const top = Object.entries(stat.words).sort((a, b) => b[1] - a[1])[0]; return top && top[1] >= 2 ? top[0] : null; };
/** 配方縮圖（原型 thumb）：最近一杯有照片就用照片，沒有就寫粉水比。 */
function RecipeThumb({ brewId, text }: { brewId?: string; text: string }) {
  const photo = useBrewPhoto(brewId);
  // eslint-disable-next-line @next/next/no-img-element -- 手機本機的 blob 圖，不經 next/image。
  return <span className="cm-dc-tn">{photo ? <img src={photo} alt="" /> : text}</span>;
}
const minutes = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

type Shelf = { id: string; name: string }[];
/** 原型的線條手：拇指在豆袋後面、其他手指在前面，像真的捏起來。 */
function Hand({ thumb = false, style }: { thumb?: boolean; style: React.CSSProperties }) {
  return <span className={thumb ? "cm-dc-hand is-thumb" : "cm-dc-hand"} style={style} aria-hidden="true"><svg viewBox="130 -300 140 520">
    <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">{thumb
      ? <><path d="M196 -6V-300" /><path d="M196 -6C196 22 194 48 190 70C178 82 162 98 152 114C146 124 144 134 150 140C158 146 170 134 180 120" /></>
      : <><path d="M240 -6V-300" /><path d="M180 116C181 126 183 134 183 142L183 202C183 215.2 201 215.2 201 202L200.5 150L201.5 150L201 212C201 225.8 220 225.8 220 212L219.5 152L220.5 152L220 206C220 219.2 238 219.2 238 206L237.5 154L238.5 154L238 188C238 199.9 254 199.9 254 188L254 140C256 128 258 118 257 108C256 94 250 82 244 70C240 48 239 22 240 -6" /></>}</g></svg></span>;
}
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
  const [recipeStats, setRecipeStats] = useState<Record<string, RecipeStat>>({}), [allRecipes, setAllRecipes] = useState(false);
  const [query, setQuery] = useState(""), [searching, setSearching] = useState(false);
  const router = useRouter(), shelfRef = useRef<HTMLElement>(null);
  const [pick, setPick] = useState<{ id: string; x: number; y: number } | null>(null);
  /** 線條手伸下來碰一下豆袋，一起往上帶走，再進準備頁。減少動態時直接過去。 */
  function pickBag(event: MouseEvent<HTMLAnchorElement>, id: string, href: string) {
    const shelfBox = shelfRef.current?.getBoundingClientRect(), bag = event.currentTarget.getBoundingClientRect();
    if (!shelfBox || pick || window.matchMedia("(prefers-reduced-motion: reduce)").matches || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    setPick({ id, x: bag.left - shelfBox.left + bag.width / 2 - 56 * .63, y: bag.top - shelfBox.top + 46 - 208 });
    router.prefetch(href);
    setTimeout(() => router.push(href), 1150);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      const now = new Date(), hour = now.getHours();
      const brews = new LocalBrewRepository().listJournalEntries();
      const brewed = brews.ok && brews.value.some(brew => brew.completedAt && new Date(brew.completedAt).toDateString() === now.toDateString());
      const greet: [string, string] = brewed ? ["今天沖過了，", "再來一杯？"] : hour < 11 ? ["早安，", "今天沖哪一支？"] : hour < 18 ? ["今天還沒沖，", "來一杯？"] : ["晚一點的話，", "沖淡一點的？"];
      setToday({ meta: `週${WEEK[now.getDay()]} ${String(now.getMonth() + 1).padStart(2, "0")}.${String(now.getDate()).padStart(2, "0")}`, greet });
      const beans = new LocalBeanRepository().read();
      // 經典配方每列右邊：自己用這個配方沖過兩杯以上，寫最常說的那個字；縮圖用最近一杯的照片。
      const stats: Record<string, RecipeStat> = {};
      if (brews.ok) for (const brew of [...brews.value].sort((x, y) => (y.completedAt ?? "").localeCompare(x.completedAt ?? ""))) {
        if (brew.executionStatus !== "completed") continue;
        const stat = stats[brew.sourceRecipeId] ??= { cups: 0, latest: brew.id, words: {} };
        stat.cups += 1;
        for (const word of cupTasteWords(brew.flavorFeedback)) stat.words[word] = (stat.words[word] ?? 0) + 1;
      }
      setRecipeStats(stats);
      setShelf(beans.ok ? beans.value.beans.filter(bean => !bean.deletedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4).map(bean => ({ id: bean.id, name: beanDisplayName(bean) })) : []);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const q = query.trim().toLowerCase();
  const foundRecipes = q ? sorted.filter(recipe => { const v = recipe.currentVersion; return `${v.title} ${v.author} ${v.dripper} ${v.description}`.toLowerCase().includes(q); }) : [];
  const foundTopics = q ? LEARN_TOPICS.filter(topic => `${topic.title}${topic.hint}`.includes(query.trim())) : [];
  const row = (recipe: Recipe) => { const v = recipe.currentVersion; return <li key={recipe.id}><Link href={`/recipes/${recipe.id}`}>
    <RecipeThumb brewId={recipeStats[recipe.id]?.latest} text={ratio(recipe)} /><b>{v.title}</b><small>{v.author} · {v.dripper} · {ratio(recipe)}</small>
    {mostSaid(recipeStats[recipe.id]) ? <em>多數說<i>「{mostSaid(recipeStats[recipe.id])}」</i></em> : <em>{LEVEL[v.difficulty]}<i>{minutes(v.expectedTimeSeconds)}</i></em>}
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

      <section className={shelf && shelf.length === 0 ? "cm-dc-shelf is-empty" : "cm-dc-shelf"} aria-label="從豆櫃挑一包" ref={shelfRef}>
        {pick && <><Hand thumb style={{ transform: `translate(${pick.x}px, ${pick.y}px)` }} /><Hand style={{ transform: `translate(${pick.x}px, ${pick.y}px)` }} /></>}
        {shelf && shelf.length > 0 && <><span className="cm-dc-pk" aria-hidden="true">pick one</span><svg className="cm-dc-ar" viewBox="0 0 54 40" aria-hidden="true"><path d="M50 4C40 14 28 22 8 32M8 32l9-1.6M8 32l3.6-8.4" /></svg></>}
        <ul className="cm-dc-bags">{shelf?.map(bean => <li key={bean.id}><Link className={pick?.id === bean.id ? "is-lift" : undefined} onClick={event => pickBag(event, bean.id, `/brew/prepare?beanId=${encodeURIComponent(bean.id)}&returnTo=%2Fdiscover`)} href={`/brew/prepare?beanId=${encodeURIComponent(bean.id)}&returnTo=%2Fdiscover`} aria-label={`沖「${bean.name}」`}><BeanBag beanId={bean.id} name={bean.name} /></Link></li>)}
          {shelf && shelf.length === 0 && <li className="cm-dc-nobag"><Link href="/beans/new"><PaperBag name="＋" /></Link><span>豆櫃還是空的。<Link href="/beans/new">放一包進來</Link>，或<Link href="/brew/prepare">直接沖</Link>。</span></li>}
        </ul>
        <svg className="cm-dc-plank" viewBox="0 0 340 16" preserveAspectRatio="none" aria-hidden="true"><path d="M0 5C40 3.6 90 6 140 4.4S240 3 300 5.2 336 4 340 5V12C300 13.4 250 11 190 12.6S80 13.6 40 11.8 6 12.6 0 12Z" /></svg>
        <Link className="cm-dc-all" href="/collection">豆櫃 ›</Link>
      </section>

      <CommunityCups />
      <section className="cm-dc-sec" aria-labelledby="cm-dc-classic"><div className="cm-dc-sh"><h2 id="cm-dc-classic">經典配方</h2>{sorted.length > 4 && <button type="button" aria-expanded={allRecipes} onClick={() => setAllRecipes(open => !open)}>{allRecipes ? "收起" : "全部 ›"}</button>}</div>
        <ul className="cm-dc-rl">{(allRecipes ? sorted : sorted.slice(0, 4)).map(row)}</ul></section>

      <Link className="cm-dc-first" href="/learn/first"><LearnIcon name="first" /><span><b>第一次手沖？</b><small>從這裡開始，五分鐘看懂</small></span><em aria-hidden="true">start here</em></Link>

      <section className="cm-dc-sec" aria-labelledby="cm-dc-learn"><div className="cm-dc-sh"><h2 id="cm-dc-learn">學手沖</h2></div>
        <ul className="cm-dc-lg">{LEARN_TOPICS.map(topic => <li key={topic.key}><Link href={`/learn/${topic.key}`}><LearnIcon name={topic.key} /><span>{topic.title}<small>{topic.hint}</small></span></Link></li>)}</ul></section>

    </>}
  </main>;
}
