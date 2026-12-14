"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { sharedCupSchema, type SharedCup } from "@/domain/shared-cup";
import { bagToneFor, PaperBag } from "./paper-bag";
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

/** 探索頁的「大家在沖」（原型 explore.js .xfc + polish v48）：一張張白卡左右滑。
 * 上面縮圖＋配方名＋豆子 · 濾杯，中間他說的一句話，下面三個數字，最後「用這個配方沖」。沒有人公開就不佔版面。 */
export function CommunityCups({ cups }: { cups: SharedCup[] | null }) {
  const [on, setOn] = useState(0);
  if (!cups || cups.length === 0) return null;
  const others = new Set(cups.map(cup => cup.nickname)).size - 1;
  return <section className="cm-dc-sec cm-dc-fc" aria-labelledby="cm-dc-feed"><div className="cm-dc-sh"><h2 id="cm-dc-feed">大家在沖</h2>{others > 0 && <span className="cm-dc-who">{cups[0].nickname} 和 {others} 人</span>}</div>
    <ul className="cm-dc-rail" onScroll={event => { const el = event.currentTarget, first = el.firstElementChild; if (first instanceof HTMLElement) setOn(Math.round(el.scrollLeft / (first.offsetWidth + 14))); }}>{cups.map(cup => {
      const dose = cup.doseGrams, ratio = ratioText(cup.ratio), temp = cup.temperatureCelsius;
      const headline = cup.words || (cup.tasteWords.length ? `${cup.tasteWords.slice(0, 3).join("、")}。` : null);
      return <li key={cup.id} className="cm-dc-fcard">
        <Link href={`/cups/${encodeURIComponent(cup.id)}`}>
          <span className="xtp"><span className="cp"><PaperBag name={cup.beanName ?? ""} tone={bagToneFor(cup.beanName ?? cup.id)} className="still" /></span>
            <span><b className="h3">{cup.recipeTitle}</b><small className="xbn">{[cup.beanName, cup.dripper].filter(Boolean).join(" · ")}</small></span></span>
          {headline && <span className="xq">「{headline}」</span>}
          {(dose !== null || ratio || temp !== null) && <span className="xnm">
            {dose !== null && <span><b>{dose}<i>g</i></b><small>粉</small></span>}
            {ratio && <span><b>{ratio}</b><small>粉水比</small></span>}
            {temp !== null && <span><b>{temp}<i>°</i></b><small>水溫</small></span>}
          </span>}
        </Link>
        <Link className="xus" href={`/brew/prepare?sharedCup=${encodeURIComponent(cup.id)}&returnTo=%2Fdiscover`}>用這個配方沖</Link>
      </li>;
    })}</ul>
    {cups.length > 1 && <div className="cm-dc-dots" aria-hidden="true">{cups.map((cup, index) => <i key={cup.id} className={index === on ? "on" : undefined} />)}</div>}
  </section>;
}
