"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Recipe } from "@/domain";
import { LocalUserRecipeRepository } from "@/repositories/local-user-recipe-repository";
import { BrewPreparationForm } from "./brew-preparation-form";

/** 「沖這個」：用我的配方開準備頁。配方存在這支手機上，所以在瀏覽器裡讀。 */
export function MyRecipePrepare({ recipeId, beanId, recipes, returnTo }: { recipeId: string; beanId?: string; recipes: Recipe[]; returnTo?: string }) {
  const [state, setState] = useState<{ status: "loading" } | { status: "missing" } | { status: "ready"; recipe: Recipe }>({ status: "loading" });
  useEffect(() => {
    const timer = setTimeout(() => { const recipe = new LocalUserRecipeRepository().get(recipeId); setState(recipe ? { status: "ready", recipe } : { status: "missing" }); }, 0);
    return () => clearTimeout(timer);
  }, [recipeId]);
  if (state.status === "loading") return <main className="state-page"><p role="status">讀取中…</p></main>;
  if (state.status === "missing") return <main className="state-page"><p role="status">找不到這個配方，可能已經刪掉了。</p><Link href="/me/recipes">回我的配方</Link></main>;
  return <BrewPreparationForm recipe={state.recipe} recipes={recipes} beanId={beanId} returnTo={returnTo ?? "/me/recipes"} />;
}
