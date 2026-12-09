"use client";
import { LocalUserRecipeRepository } from "@/repositories/local-user-recipe-repository";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LocalSavedCupRepository, type SavedCup } from "@/repositories/local-saved-cup-repository";
import { LocalSavedRecipeRepository, type SavedRecipe } from "@/repositories/local-saved-recipe-repository";
import { useProfile } from "@/hooks/use-profile";
import { meSummary } from "@/domain/me-summary";
import type { Brew, Recipe } from "@/domain";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { LocalBrewPreparationRepository } from "@/repositories/local-brew-preparation-repository";
import type { SavedBrewPreparation } from "@/domain/brew-preparation";
import { PaperBag } from "./paper-bag";
import { useAuth } from "./auth-provider";
import { LocalBrewingHabitsRepository } from "@/repositories/local-brewing-habits-repository";
import { normalizeBrewingHabits, type BrewingHabits } from "@/domain/brewing-habits";
import { grinders } from "@/domain/grinders";
import { readGearExtra, readLearned, saveGearExtra, type GearExtra } from "@/repositories/local-me-extras";
import { LEARN_TOPICS, LearnIcon } from "./learn-topics";
import { rememberLearnIconClicks } from "./learn-icon-fly";

rememberLearnIconClicks();
import "./me-v46.css";

const W = 342, X = (hour: number) => 12 + (hour - 6) / 18 * (W - 24), Y = (hour: number) => 70 - Math.sin((hour - 6) / 18 * Math.PI) * 52;
const GEAR_ICON = {
  drip: "M4.4 6h17.2l-6.2 9.4h-4.8zM10.4 19h5.2M8 22h10",
  grind: "M7 9h12l-1.6 12H8.6zM9 9V6.5h8V9M13 3.6v2.9M13 3.6h4.4",
  kettle: "M6 10h11v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM17 13c3 0 4-3 6-4M8.6 10c0-2 1.4-3 3-3s3 1 3 3",
  scale: "M4 16h18v4H4zM8 16v-2h10v2M11 18h4",
} as const;
const DRIPPERS = ["V60 02", "Kalita 155", "Origami M", "聰明濾杯"], KETTLES = ["細口壺 0.6 L", "溫控壺 0.9 L"], SCALES = ["有計時的秤", "一般廚房秤", "沒有秤"];
const LEARN_SHORT: Record<string, string> = { first: "第一次", grind: "磨多細", temp: "水溫", ratio: "粉水比", drip: "濾杯", taste: "品飲" };
const nextOf = (list: readonly string[], current: string | undefined) => list[(list.indexOf(current ?? "") + 1) % list.length];
const ARC = "M" + Array.from({ length: 37 }, (_, index) => { const hour = 6 + index / 2; return `${X(hour).toFixed(1)} ${Y(hour).toFixed(1)}`; }).join("L");

/** 我：不是帳號頁，是你和咖啡的這一期（原型 v46）。 */
export function ProfileSummary() {
  const { status, storedProfile, notice } = useProfile();
  const auth = useAuth();
  const [brews, setBrews] = useState<Brew[] | null>(null), [plans, setPlans] = useState<SavedBrewPreparation[]>([]), [collected, setCollected] = useState<SavedCup[]>([]), [savedRecipes, setSavedRecipes] = useState<SavedRecipe[]>([]);
  const [myRecipes, setMyRecipes] = useState<Recipe[]>([]);
  const [today] = useState(() => new Date());
  const [habits, setHabits] = useState<BrewingHabits | null>(null), [extra, setExtra] = useState<GearExtra>({}), [learned, setLearned] = useState<string[]>([]), [swapping, setSwapping] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      const read = new LocalBrewRepository().listJournalEntries(); setBrews(read.ok ? read.value : []);
      const saved = new LocalBrewPreparationRepository().read(); setPlans(saved.ok ? saved.value.entries : []); { const mine = new LocalUserRecipeRepository().list(); setMyRecipes(mine.ok ? mine.value : []); }
      const cups = new LocalSavedCupRepository().list(); setCollected(cups.ok ? cups.value : []); const recipes = new LocalSavedRecipeRepository().list(); setSavedRecipes(recipes.ok ? recipes.value : []);
      const read2 = new LocalBrewingHabitsRepository().load(); setHabits(read2.ok ? read2.value : null); setExtra(readGearExtra()); setLearned(readLearned());
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  function swap(kind: keyof typeof GEAR_ICON) {
    setSwapping(kind); window.setTimeout(() => setSwapping(null), 320);
    if (kind === "kettle" || kind === "scale") { const next = { ...extra, [kind]: nextOf(kind === "kettle" ? KETTLES : SCALES, extra[kind]) }; if (saveGearExtra(next)) setExtra(next); return; }
    const input: Omit<BrewingHabits, "updatedAt"> = { ...habits };
    delete (input as Partial<BrewingHabits>).updatedAt;
    if (kind === "drip") input.dripper = nextOf(DRIPPERS, habits?.dripper);
    else { const ids = grinders.map(item => item.id), id = ids[(ids.indexOf(habits?.grinderId ?? "") + 1) % ids.length]; input.grinderId = id; if (input.grind && input.grind.grinderId !== id) delete input.grind; }
    try { const saved = new LocalBrewingHabitsRepository().save(normalizeBrewingHabits(input, new Date().toISOString())); if (saved.ok) setHabits(saved.value); } catch { /* 存不了就維持原樣 */ }
  }

  if (status === "loading" || brews === null) return <main className="cm-me"><p className="cm-me-s" role="status">正在讀取…</p></main>;

  const summary = meSummary(brews, today), name = storedProfile?.profile.displayName;
  const signedIn = auth.status === "authenticated";
  const firstDone = brews.map(brew => brew.completedAt).filter((at): at is string => !!at).sort()[0];
  const since = firstDone ? `${new Date(firstDone).getFullYear()} 年 ${new Date(firstDone).getMonth() + 1} 月開始沖 · ` : "";
  const [top, ...rest] = summary.words;

  return <main className="cm-me">
    <header className="cm-me-mast"><span />
      <Link href="/me/settings" className="cm-me-gear" aria-label="設定"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" /></svg></Link>
    </header>
    {notice && <p className="cm-me-s" role="status">{notice}</p>}

    {signedIn && name ? <section className="cm-me-prof"><span className="cm-me-av" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span><div><h1>{name}</h1><small>{since}{summary.total} 杯{signedIn ? "" : " · 只存在這台裝置"}</small></div></section>
      : <section className="cm-me-welc"><h1>你的每一杯，<br />都留在這裡。</h1><p>登入之後，換了手機，日誌和配方都還在。</p></section>}
    {!signedIn && auth.status !== "loading" && <Link className="cm-me-login" href="/auth?next=/me">登入或註冊</Link>}

    <p className="cm-me-mon">{today.getFullYear()} 年 {today.getMonth() + 1} 月</p>
    <div className="cm-me-big"><b>{summary.monthCount}</b><span>杯，<br />這一個月你沖的</span></div>
    {<figure className="cm-me-clock">
      <svg viewBox={`0 0 ${W} 110`} role="img" aria-label={`這個月沖的 ${summary.hours.length} 杯，畫在一天的時間上`}>
        <path className="ax" d={ARC} /><path className="ax base" d={`M12 88H${W - 12}`} />
        {[6, 12, 18, 24].map(hour => <g key={hour}><path className="tk" d={`M${X(hour)} 84v8`} /><text x={X(hour)} y="106" textAnchor={hour === 6 ? "start" : hour === 24 ? "end" : "middle"}>{hour === 24 ? "0" : hour}:00</text></g>)}
        {summary.morningHour !== null && <circle className="sun" cx={X(summary.morningHour)} cy={Y(summary.morningHour) - 16} r="5" />}
        {summary.hours.map((hour, index) => <circle key={index} className="cd" cx={X(hour).toFixed(1)} cy={Y(hour).toFixed(1)} r="3.2" />)}
      </svg>
      <figcaption>{summary.when ?? "這個月還沒沖。沖了，就會在這條線上留一個點。"}</figcaption>
    </figure>}

    <section className="cm-me-sec" aria-labelledby="cm-me-words">
      <h2 id="cm-me-words">你常說的味道</h2><p className="cm-me-s">從你記下的每一杯整理出來</p>
      {top ? <><p className="cm-me-wq"><span>{top[0]}</span><small>說了 {top[1]} 次</small></p>{rest.length > 0 && <p className="cm-me-wr">{rest.slice(0, 5).map(([word]) => word).join(" / ")}</p>}</>
        : <p className="cm-me-empty">沖完說一句、點幾個感覺，這裡就會慢慢長出來。</p>}
      {summary.favoriteBean && <Link className="cm-me-fav" href="/collection"><PaperBag name={summary.favoriteBean.name} /><span><small>沖最多次的豆子</small><b>{summary.favoriteBean.name}</b></span><em><b>{summary.favoriteBean.count}</b><br />杯</em></Link>}
    </section>

    <section className="cm-me-sec" aria-labelledby="cm-me-gear">
      <h2 id="cm-me-gear">我的器材</h2><p className="cm-me-s">你手邊有的，點一下就換</p>
      <div className="cm-me-gr">{([["drip", "濾杯", habits?.dripper], ["grind", "磨豆機", habits?.grinderId ? grinders.find(item => item.id === habits.grinderId)?.name ?? habits.grinderId : undefined], ["kettle", "手沖壺", extra.kettle], ["scale", "秤", extra.scale]] as const).map(([kind, label, value]) =>
        <button type="button" key={kind} onClick={() => swap(kind)} aria-label={`${label}：${value ?? "還沒選"}，點一下換`}>
          <svg viewBox="0 0 26 26" aria-hidden="true"><path d={GEAR_ICON[kind]} /></svg><span>{label}</span><b className={swapping === kind ? "is-sw" : undefined}>{value ?? "還沒選"}</b></button>)}</div>
    </section>

    <section className="cm-me-sec" aria-labelledby="cm-me-learn">
      <h2 id="cm-me-learn" className="cm-me-h2row">學手沖<Link href="/discover#cm-dc-learn">{LEARN_TOPICS.filter(topic => learned.includes(topic.key)).length}/{LEARN_TOPICS.length} 篇 ›</Link></h2>
      <ul className="cm-me-lrn">{LEARN_TOPICS.map(topic => <li key={topic.key}><Link href={`/learn/${topic.key}`} className={learned.includes(topic.key) ? "is-ok" : undefined} aria-label={`${topic.title}${learned.includes(topic.key) ? "，讀過了" : ""}`}><LearnIcon name={topic.key} />{LEARN_SHORT[topic.key]}</Link></li>)}</ul>
    </section>

    <section className="cm-me-sec" aria-labelledby="cm-me-plans">
      <h2 id="cm-me-plans" className="cm-me-h2row">我存的配方<Link className="cm-me-more" href="/me/recipes">我的配方 ›</Link></h2>
      {myRecipes.length > 0 && <ul className="cm-me-plans">{myRecipes.slice(0, 3).map(recipe => <li key={recipe.id}><Link href={`/me/recipes/${encodeURIComponent(recipe.id)}`}><b>{recipe.currentVersion.title}</b><small>我的配方 · {recipe.currentVersion.dripper} · 1:{(recipe.currentVersion.totalWaterGrams / recipe.currentVersion.doseGrams).toFixed(1)}</small></Link></li>)}</ul>}
      {plans.length ? <ul className="cm-me-plans">{plans.slice(0, 3).map(plan => <li key={plan.id}><Link href={`/brew/prepare?preparationId=${encodeURIComponent(plan.id)}`}><b>{plan.snapshot.title}</b><small>{[plan.snapshot.bean?.name, `1:${(plan.snapshot.totalWaterGrams.value / plan.snapshot.doseGrams.value).toFixed(1)}`].filter(Boolean).join(" · ")}</small></Link></li>)}</ul>
        : <p className="cm-me-empty">在準備頁按「先存起來」，下次想沖的就會在這裡。</p>}
    </section>
    <section className="cm-me-sec" aria-labelledby="cm-me-collected">
      <h2 id="cm-me-collected">收藏</h2>
      {collected.length || savedRecipes.length ? <ul className="cm-me-plans">{savedRecipes.map(item => <li key={`r-${item.recipeId}`}><Link href={`/recipes/${encodeURIComponent(item.recipeId)}`}><b>{item.title}</b><small>配方 · {item.byline}</small></Link></li>)}{collected.map(({ detail: { cup } }) => <li key={cup.id}><Link href={`/cups/${encodeURIComponent(cup.id)}`}><b>{cup.recipeTitle}</b><small>{[cup.nickname, cup.beanName, cup.ratio !== null ? `1:${Number.isInteger(cup.ratio) ? cup.ratio : cup.ratio.toFixed(1)}` : null].filter(Boolean).join(" · ")}</small></Link></li>)}</ul>
        : <p className="cm-me-empty">在「大家在沖」看到想試的，按右上角存起來，就會在這裡。</p>}
    </section>
  </main>;
}
