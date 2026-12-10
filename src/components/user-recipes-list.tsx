"use client";
import Link from "next/link";
import { TopBar, TopBarIcon } from "./top-bar";
import { useEffect, useState } from "react";
import type { Recipe } from "@/domain";
import { LocalUserRecipeRepository } from "@/repositories/local-user-recipe-repository";
import { SYNC_EVENT } from "./cloud-sync-runner";
import "./user-recipes.css";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
const ratio = (recipe: Recipe) => `1:${(recipe.currentVersion.totalWaterGrams / recipe.currentVersion.doseGrams).toFixed(1).replace(/\.0$/, "")}`;

/** 我的配方：自己存的、自己改過的。點「沖這個」到準備頁，點名字改它。 */
export function UserRecipesList() {
  const [recipes, setRecipes] = useState<Recipe[] | null>(null), [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const load = () => { const read = new LocalUserRecipeRepository().list(); if (read.ok) { setRecipes(read.value); setError(null); } else { setRecipes([]); setError(read.message); } };
    const timer = setTimeout(load, 0);
    // 登入後背景同步拉下別台手機的配方，列表跟著更新
    window.addEventListener(SYNC_EVENT, load);
    return () => { clearTimeout(timer); window.removeEventListener(SYNC_EVENT, load); };
  }, []);

  return <main className="cm-myl">
    <TopBar back={{ href: "/me", label: "回到我" }} title="我的配方">
      <Link className="cm-tb-btn" href="/me/recipes/new" aria-label="新配方">{TopBarIcon.add}</Link>
    </TopBar>
    <h1 className="cm-pg-h">我的配方</h1>
    {error && <p className="cm-myl-sub" role="alert">{error}</p>}
    {recipes === null ? <p className="cm-myl-sub" role="status">讀取中…</p>
      : recipes.length === 0 ? <div className="cm-myl-empty">
        <p>還沒有自己的配方。</p>
        <Link href="/me/recipes/new">＋ 從頭開始</Link>
      </div>
      : <ul className="cm-myl-list">{recipes.map(recipe => { const v = recipe.currentVersion; return <li key={recipe.id}>
        <Link className="nm" href={`/me/recipes/${encodeURIComponent(recipe.id)}`}><b>{v.title}</b><small>{v.dripper} · {ratio(recipe)} · {v.temperatureCelsius}° · {clock(v.expectedTimeSeconds)} · {v.steps.length} 段</small></Link>
        <Link className="go" href={`/brew/prepare?myRecipe=${encodeURIComponent(recipe.id)}&returnTo=%2Fme%2Frecipes`}>沖這個</Link>
      </li>; })}</ul>}
  </main>;
}
