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
import { rememberLearnIconClicks } from "./learn-icon-fly";

rememberLearnIconClicks();
import { useDiscoveryPreferences } from "./discovery-preferences-provider";
import { DiscoverShelf } from "./discover-shelf";
import { CommunityCups, matchCommunityCups, useCommunityCups } from "./community-cups";
import { useBrewPhoto } from "./cup-picture";
import { cupTasteWords } from "@/domain/cup-tasting";
import "./discover-v46.css";
import { LineChevron } from "./line-chevron";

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
/** 評價是人說的話：用手寫（原型 polish.js HW），英文對得上就寫英文，否則寫中文手寫。 */
const HW: Record<string, string> = { 甜: "sweet", 乾淨: "clean", 穩定: "steady", 花香: "floral", 明亮: "bright", 順口: "smooth", 可可: "cocoa", 水蜜桃: "peachy", 酸甜: "juicy", 平衡: "balanced", 厚實: "rich", 超甜: "so sweet", 清爽: "fresh", 堅果: "nutty", 厚: "rich", 果汁感: "juicy", 巧克力: "chocolate" };
function ReviewWord({ word }: { word: string }) {
  const en = HW[word];
  return <em className={en ? "hw" : "hw zh"} aria-label={`多數說${word}`}>{en ?? word}</em>;
}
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
  const [recipeStats, setRecipeStats] = useState<Record<string, RecipeStat>>({}), [allRecipes, setAllRecipes] = useState(false);
  const [query, setQuery] = useState(""), [searching, setSearching] = useState(false), [note, setNote] = useState("");
  useEffect(() => { if (!note) return; const timer = setTimeout(() => setNote(""), 2400); return () => clearTimeout(timer); }, [note]);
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
      setShelf(beans.ok ? beans.value.beans.filter(bean => !bean.deletedAt).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map(bean => ({ id: bean.id, name: beanDisplayName(bean) })) : []);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const q = query.trim().toLowerCase();
  const foundRecipes = q ? sorted.filter(recipe => { const v = recipe.currentVersion; return `${v.title} ${v.author} ${v.dripper} ${v.description}`.toLowerCase().includes(q); }) : [];
  const community = useCommunityCups();
  const foundCups = q ? matchCommunityCups(community, q) : [];
  const foundTopics = q ? LEARN_TOPICS.filter(topic => `${topic.title}${topic.hint}`.includes(query.trim())) : [];
  const row = (recipe: Recipe) => { const v = recipe.currentVersion; return <li key={recipe.id}><Link href={`/recipes/${recipe.id}`}>
    <RecipeThumb brewId={recipeStats[recipe.id]?.latest} text={ratio(recipe)} /><b>{v.title}</b><small>{v.author} · {v.dripper} · {ratio(recipe)}</small>
    {mostSaid(recipeStats[recipe.id]) ? <ReviewWord word={mostSaid(recipeStats[recipe.id]) ?? ""} /> : <em>{LEVEL[v.difficulty]}<i>{minutes(v.expectedTimeSeconds)}</i></em>}
  </Link></li>; };

  return <main className="cm-dc">
    {note && <p className="cm-dc-toast" role="status">{note}</p>}
    <header className="cm-dc-top"><span className="cm-dc-brand">CupMaster</span>
      <span className="cm-dc-rt"><button type="button" aria-label="搜尋" aria-expanded={searching} onClick={() => { setSearching(open => !open); setQuery(""); }}><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.6" /><path d="M13.2 13.2 17 17" /></svg></button><button type="button" aria-label="問 AI" onClick={() => setNote("問 AI 還沒開放，先用搜尋找配方")}>AI</button></span>
    </header>
    {searching && <label className="cm-dc-srch"><span className="cm-sr">找配方或學手沖</span><input autoFocus type="search" enterKeyHint="search" placeholder="找配方、濾杯、問題" value={query} onChange={event => setQuery(event.target.value)} /></label>}

    {q ? <section className="cm-dc-res" aria-live="polite">
      {foundRecipes.length > 0 && <><h2>配方</h2><ul className="cm-dc-rl">{foundRecipes.map(row)}</ul></>}
      {foundCups.length > 0 && <CommunityCups cups={foundCups.slice(0, 6)} />}
      {foundTopics.length > 0 && <><h2>學手沖</h2><ul className="cm-dc-lg">{foundTopics.map(topic => <li key={topic.key}><Link href={`/learn/${topic.key}`}><LearnIcon name={topic.key} /><span>{topic.title}<small>{topic.hint}</small></span></Link></li>)}</ul></>}
      {!foundRecipes.length && !foundCups.length && !foundTopics.length && <p className="cm-dc-none">找不到「{query.trim()}」。換個說法試試，例如「V60」或「水溫」。</p>}
    </section> : <>
      <p className="cm-dc-meta">{today?.meta ?? " "}</p>
      <h1 className="cm-dc-h">{today ? <>{today.greet[0]}<br />{today.greet[1]}</> : " "}</h1>

      <DiscoverShelf shelf={shelf} shelfRef={shelfRef} pick={pick} onPick={pickBag} />

      <CommunityCups cups={community} />
      <section className="cm-dc-sec" aria-labelledby="cm-dc-classic"><div className="cm-dc-sh"><h2 id="cm-dc-classic">經典配方</h2>{sorted.length > 4 && <button type="button" aria-expanded={allRecipes} onClick={() => setAllRecipes(open => !open)}>{allRecipes ? "收起" : <>全部<LineChevron /></>}</button>}</div>
        <ul className="cm-dc-rl">{(allRecipes ? sorted : sorted.slice(0, 4)).map(row)}</ul></section>

      <Link className="cm-dc-first" href="/learn/first"><LearnIcon name="first" /><span><b>第一次手沖？</b><small>從這裡開始，五分鐘看懂</small></span><em aria-hidden="true">start here</em></Link>

      <section className="cm-dc-sec" aria-labelledby="cm-dc-learn"><div className="cm-dc-sh"><h2 id="cm-dc-learn">學手沖</h2></div>
        <ul className="cm-dc-lg">{LEARN_TOPICS.map(topic => <li key={topic.key}><Link href={`/learn/${topic.key}`}><LearnIcon name={topic.key} /><span>{topic.title}<small>{topic.hint}</small></span></Link></li>)}</ul></section>

    </>}
  </main>;
}
