"use client";
import type { Recipe } from "@/domain";

/**
 * 準備頁「換沖法」抽屜裡的清單：自己的配方排在最上面，下面才是經典配方。
 * 每列照原型 v46 index.html 的 sheet('今天怎麼沖')：名稱，下面一行小字寫濾杯和粉水比。
 * 點一下就換；換配方會讓準備頁重新載入，抽屜跟著收起來。
 */
export function RecipeChoiceList({ recipes, value, onPick }: { recipes: Recipe[]; value: string; onPick(recipe: Recipe): void }) {
  const mine = recipes.filter(recipe => recipe.type === "personal");
  const others = recipes.filter(recipe => recipe.type !== "personal");
  const row = (recipe: Recipe) => {
    const v = recipe.currentVersion, ratio = v.doseGrams > 0 ? Math.round(v.totalWaterGrams / v.doseGrams * 10) / 10 : null;
    const on = recipe.id === value;
    return <li key={recipe.id}><button type="button" aria-pressed={on} onClick={() => { if (!on) onPick(recipe); }}>
      <span className="w">{v.title}</span><small>{[v.dripper, ratio && `1:${ratio}`].filter(Boolean).join(" · ")}</small>
      {on && <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 5" /></svg>}
    </button></li>;
  };
  return <div className="cm-rcl">
    {mine.length > 0 && <><h3>我的</h3><ul>{mine.map(row)}</ul></>}
    {others.length > 0 && <>{mine.length > 0 && <h3>經典</h3>}<ul>{others.map(row)}</ul></>}
  </div>;
}
