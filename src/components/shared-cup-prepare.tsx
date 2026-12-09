"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Recipe } from "@/domain";
import { recipeFromSharedCup } from "@/domain/shared-cup";
import { BrewPreparationForm } from "./brew-preparation-form";
import { loadSharedCup } from "./shared-cup-loader";

/** 「用這杯沖」：拿別人公開的配方當起點。按「開始沖」才會存成你的一杯；返回就什麼都不存。 */
export function SharedCupPrepare({ cupId, beanId, recipes, returnTo }: { cupId: string; beanId?: string; recipes: Recipe[]; returnTo?: string }) {
  const [state, setState] = useState<{ status: "loading" } | { status: "missing" } | { status: "ready"; recipe: Recipe; recipes: Recipe[] }>({ status: "loading" });
  useEffect(() => {
    let alive = true;
    void loadSharedCup(cupId).then(result => {
      if (!alive) return;
      if (!result) { setState({ status: "missing" }); return; }
      const recipe = recipeFromSharedCup(result.detail, new Date().toISOString());
      setState({ status: "ready", recipe, recipes: [recipe, ...recipes] });
    });
    return () => { alive = false; };
  }, [cupId, recipes]);
  if (state.status === "loading") return <main className="state-page"><p role="status">讀取中…</p></main>;
  if (state.status === "missing") return <main className="state-page"><p role="status">這杯已經不公開了，也不在你的收藏裡。</p><Link href="/discover">回探索</Link></main>;
  return <BrewPreparationForm recipe={state.recipe} recipes={state.recipes} beanId={beanId} returnTo={returnTo} />;
}
