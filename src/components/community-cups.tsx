"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { sharedCupSchema, type SharedCup } from "@/domain/shared-cup";
import { feedbackCopy } from "./feedback-copy";

const TAGS: Record<string, string> = feedbackCopy.tags;
const ratioText = (ratio: number | null) => ratio === null ? null : `1:${Number.isInteger(ratio) ? ratio : ratio.toFixed(1)}`;

/** 探索頁的「大家在沖」：別人公開的一杯（豆子、配方、說了什麼）。讀不到就安靜地顯示空狀態。 */
export function CommunityCups() {
  const [cups, setCups] = useState<SharedCup[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/community").then(response => response.json()).then((body: unknown) => {
      const list = typeof body === "object" && body !== null && "cups" in body && Array.isArray(body.cups) ? body.cups : [];
      if (alive) setCups(list.flatMap((item: unknown) => { const parsed = sharedCupSchema.safeParse(item); return parsed.success ? [parsed.data] : []; }));
    }).catch(() => { if (alive) setCups([]); });
    return () => { alive = false; };
  }, []);

  return <section className="cm-dc-sec" aria-labelledby="cm-dc-feed"><div className="cm-dc-sh"><h2 id="cm-dc-feed">大家在沖</h2></div>
    {cups === null ? <p className="cm-dc-feed-none">讀取中…</p>
      : cups.length === 0 ? <p className="cm-dc-feed-none">還沒有人公開。沖完在那一杯打開「公開這杯」，就會出現在這裡。</p>
      : <ul className="cm-dc-feed">{cups.map(cup => {
        const numbers = [cup.dripper, ratioText(cup.ratio), cup.temperatureCelsius !== null ? `${cup.temperatureCelsius}°` : null].filter(Boolean).join(" · ");
        const body = <>
          <small>{cup.nickname}{cup.beanName ? ` · ${cup.beanName}` : ""}</small>
          <b>{cup.recipeTitle}</b>
          {numbers && <span className="n">{numbers}</span>}
          {cup.words && <q>{cup.words}</q>}
          {(cup.stars !== null || cup.tasteTags.length > 0) && <span className="t">{cup.stars !== null && <span aria-label={`${cup.stars} 顆星`}>{"★".repeat(cup.stars)}</span>}{cup.tasteTags.map(tag => <i key={tag}>{TAGS[tag] ?? tag}</i>)}</span>}
        </>;
        return <li key={`${cup.nickname}-${cup.id}`}>{cup.sourceRecipeId ? <Link href={`/recipes/${encodeURIComponent(cup.sourceRecipeId)}`}>{body}</Link> : <div>{body}</div>}</li>;
      })}</ul>}
  </section>;
}
