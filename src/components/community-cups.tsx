"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { sharedCupSchema, type SharedCup } from "@/domain/shared-cup";
import { bagToneFor, PaperBag } from "./paper-bag";
import { HandNote } from "../../design/base-ui/components/Cupmaster";
const ratioText = (ratio: number | null) => ratio === null ? null : `1:${Number.isInteger(ratio) ? ratio : ratio.toFixed(1)}`;

/** 讀別人公開的杯子；讀不到就當作沒有。 */
export function useCommunityCups() {
  const [cups, setCups] = useState<SharedCup[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/community").then(response => response.json()).then((body: unknown) => {
      const list = typeof body === "object" && body !== null && "cups" in body && Array.isArray(body.cups) ? body.cups : [];
      if (alive) setCups(list.flatMap((item: unknown) => { const parsed = sharedCupSchema.safeParse(item); return parsed.success ? [parsed.data] : []; }));
    }).catch(() => { if (alive) setCups([]); });
    return () => { alive = false; };
  }, []);
  return cups;
}

/** 搜尋「大家在沖」：一句話、豆子、配方、味道（原型 explore.js search）。 */
export function matchCommunityCups(cups: SharedCup[] | null, query: string) {
  const q = query.trim().toLowerCase();
  return (cups ?? []).filter(cup => [cup.words, cup.beanName, cup.recipeTitle, cup.dripper, ...cup.tasteWords].filter(Boolean).join(" ").toLowerCase().includes(q));
}

/** 探索頁的「大家在沖」：別人公開的一杯（豆子、配方、說了什麼）。沒有就不佔版面。 */
export function CommunityCups({ cups }: { cups: SharedCup[] | null }) {
  if (!cups || cups.length === 0) return null; // 還沒有人公開就不佔版面（公開的入口在每一杯的頁面）
  return <section className="cm-dc-sec" aria-labelledby="cm-dc-feed"><div className="cm-dc-sh"><h2 id="cm-dc-feed">大家在沖</h2></div>
    {cups === null ? <p className="cm-dc-feed-none">讀取中…</p>
      : cups.length === 0 ? <p className="cm-dc-feed-none">還沒有人公開。沖完在那一杯打開「公開這杯」，就會出現在這裡。</p>
      : <ul className="cm-dc-rail">{cups.map(cup => {
        // 原型 v46 explore.js card()：上面一張豆袋靜物（公開的照片要等圖片空間，先不放），下面一句話、豆子 × 配方、數字。
        const numbers = [ratioText(cup.ratio), cup.temperatureCelsius !== null ? `${cup.temperatureCelsius}°` : null, cup.dripper].filter(Boolean).join(" · ");
        const headline = cup.words || (cup.tasteWords.length ? `${cup.tasteWords.slice(0, 3).join("、")}。` : "安安靜靜地喝完了。");
        return <li key={cup.id}><Link href={`/cups/${encodeURIComponent(cup.id)}`}>
          <span className="cp"><PaperBag name={cup.beanName ?? ""} tone={bagToneFor(cup.beanName ?? cup.id)} className="still" />{cup.tasteWords[0] && <HandNote lang="zh" className="hw">{cup.tasteWords[0]}</HandNote>}</span>
          <b>{headline}</b>
          <small>{[cup.beanName, cup.recipeTitle].filter(Boolean).join(" × ")}</small>
          {numbers && <span className="n">{numbers}</span>}
          <span className="who">{cup.nickname}</span>
        </Link></li>;
      })}</ul>}
  </section>;
}
