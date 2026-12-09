"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LocalSavedCupRepository, type SavedCup } from "@/repositories/local-saved-cup-repository";
import { LocalSavedRecipeRepository, type SavedRecipe } from "@/repositories/local-saved-recipe-repository";
import { useProfile } from "@/hooks/use-profile";
import { meSummary } from "@/domain/me-summary";
import type { Brew } from "@/domain";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { LocalBrewPreparationRepository } from "@/repositories/local-brew-preparation-repository";
import type { SavedBrewPreparation } from "@/domain/brew-preparation";
import { PaperBag } from "./paper-bag";
import { useAuth } from "./auth-provider";
import "./me-v46.css";

const W = 342, X = (hour: number) => 12 + (hour - 6) / 18 * (W - 24), Y = (hour: number) => 70 - Math.sin((hour - 6) / 18 * Math.PI) * 52;
const ARC = "M" + Array.from({ length: 37 }, (_, index) => { const hour = 6 + index / 2; return `${X(hour).toFixed(1)} ${Y(hour).toFixed(1)}`; }).join("L");

/** 我：不是帳號頁，是你和咖啡的這一期（原型 v46）。 */
export function ProfileSummary() {
  const { status, storedProfile, notice } = useProfile();
  const auth = useAuth();
  const [brews, setBrews] = useState<Brew[] | null>(null), [plans, setPlans] = useState<SavedBrewPreparation[]>([]), [collected, setCollected] = useState<SavedCup[]>([]), [savedRecipes, setSavedRecipes] = useState<SavedRecipe[]>([]);
  const [today] = useState(() => new Date());
  useEffect(() => {
    const timer = setTimeout(() => {
      const read = new LocalBrewRepository().listJournalEntries(); setBrews(read.ok ? read.value : []);
      const saved = new LocalBrewPreparationRepository().read(); setPlans(saved.ok ? saved.value.entries : []);
      const cups = new LocalSavedCupRepository().list(); setCollected(cups.ok ? cups.value : []); const recipes = new LocalSavedRecipeRepository().list(); setSavedRecipes(recipes.ok ? recipes.value : []);
    }, 0);
    return () => clearTimeout(timer);
  }, []);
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

    {name ? <section className="cm-me-prof"><span className="cm-me-av" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span><div><h1>{name}</h1><small>{since}{summary.total} 杯{signedIn ? "" : " · 只存在這台裝置"}</small></div></section>
      : <section className="cm-me-welc"><h1>你的每一杯，<br />都留在這裡。</h1><p>登入之後，換了手機，日誌和配方都還在。</p></section>}
    {!signedIn && auth.status !== "loading" && <Link className="cm-me-login" href="/auth?next=/me">登入或註冊</Link>}

    <p className="cm-me-mon">{today.getFullYear()} 年 {today.getMonth() + 1} 月</p>
    <div className="cm-me-big"><b>{summary.monthCount}</b><span>杯，<br />這一個月你沖的</span></div>
    {summary.hours.length > 0 && <figure className="cm-me-clock">
      <svg viewBox={`0 0 ${W} 110`} role="img" aria-label={`這個月沖的 ${summary.hours.length} 杯，畫在一天的時間上`}>
        <path className="ax" d={ARC} /><path className="ax base" d={`M12 88H${W - 12}`} />
        {[6, 12, 18, 24].map(hour => <g key={hour}><path className="tk" d={`M${X(hour)} 84v8`} /><text x={X(hour)} y="106" textAnchor={hour === 6 ? "start" : hour === 24 ? "end" : "middle"}>{hour === 24 ? "0" : hour}:00</text></g>)}
        {summary.morningHour !== null && <circle className="sun" cx={X(summary.morningHour)} cy={Y(summary.morningHour) - 16} r="5" />}
        {summary.hours.map((hour, index) => <circle key={index} className="cd" cx={X(hour).toFixed(1)} cy={Y(hour).toFixed(1)} r="3.2" />)}
      </svg>
      {summary.when && <figcaption>{summary.when}</figcaption>}
    </figure>}

    <section className="cm-me-sec" aria-labelledby="cm-me-words">
      <h2 id="cm-me-words">你常說的味道</h2><p className="cm-me-s">從你記下的每一杯整理出來</p>
      {top ? <><p className="cm-me-wq"><span>{top[0]}</span><small>說了 {top[1]} 次</small></p>{rest.length > 0 && <p className="cm-me-wr">{rest.slice(0, 5).map(([word]) => word).join(" / ")}</p>}</>
        : <p className="cm-me-empty">沖完說一句、點幾個感覺，這裡就會慢慢長出來。</p>}
      {summary.favoriteBean && <Link className="cm-me-fav" href="/collection"><PaperBag name={summary.favoriteBean.name} /><span><small>沖最多次的豆子</small><b>{summary.favoriteBean.name}</b></span><em><b>{summary.favoriteBean.count}</b><br />杯</em></Link>}
    </section>

    <section className="cm-me-sec" aria-labelledby="cm-me-plans">
      <h2 id="cm-me-plans">我存的配方</h2>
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
