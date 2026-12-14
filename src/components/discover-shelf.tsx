"use client";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type RefObject } from "react";
import { BeanBag } from "./bean-bag";
import { Hand } from "./pick-hand";

type Shelf = { id: string; name: string }[];
/** 三件器具，各佔一格，跟豆袋一樣大（原型 shelf.js GEAR，線稿站在架子上）。點了直接去沖。 */
const GEAR: [string, string][] = [
  ["手沖壺", "M20 102 L56 102 C60 102 61 99 60 94 L57 52 C56 46 52 44 46 44 L30 44 C24 44 20 46 19 52 L16 94 C15 99 16 102 20 102 Z M26 44 C26 38 30 36 38 36 C46 36 50 38 50 44 M34 36 L34 32 L42 32 L42 36 M19 58 C10 56 4 40 4 28 L2 22 M57 56 C66 60 68 74 58 84"],
  ["V60 02", "M6 40 L70 40 L48 80 L28 80 Z M16 44 L32 78 M38 42 L38 78 M60 44 L44 78 M70 46 C78 48 78 64 62 66 M14 80 L62 80 M20 80 C17 98 18 102 26 102 L50 102 C58 102 59 98 56 80"],
  ["Comandante", "M26 102 L50 102 L50 30 L26 30 Z M26 46 L50 46 M26 86 L50 86 M38 30 L38 20 L66 12 M66 12 C70 10 74 14 70 18 C67 21 63 18 66 12"],
];
const prepareHref = (id: string) => `/brew/prepare?beanId=${encodeURIComponent(id)}&returnTo=%2Fdiscover`;

/**
 * 探索頁的豆架（原型 shelf.js）：器具站在前三格，豆子接在後面，最後一格是「加一包」。
 * 四格一樣寬、剛好塞滿頁面欄寬；一開始停在最右邊，豆子越多器具越往左被推出去。
 * 「pick one」和箭頭永遠指著最後一包，滑走就淡掉；沒有豆子就不寫。
 */
export function DiscoverShelf({ shelf, shelfRef, pick, onPick }: {
  shelf: Shelf | null; shelfRef: RefObject<HTMLElement | null>; pick: { id: string; x: number; y: number } | null;
  onPick: (event: MouseEvent<HTMLAnchorElement>, id: string, href: string) => void;
}) {
  const rowRef = useRef<HTMLUListElement>(null);
  const [slot, setSlot] = useState<{ slot: number; tail: number } | null>(null);
  const [aim, setAim] = useState<{ x: number; y: number; on: boolean } | null>(null);

  const size = useCallback(() => {
    const shelfEl = shelfRef.current, page = shelfEl?.parentElement;
    if (!shelfEl || !page) return;
    const p = page.getBoundingClientRect(), r = shelfEl.getBoundingClientRect();
    // 豆架往右出血：最後一格（＋）仍停在跟頁面文字同一條右邊線（24px）
    const padR = Math.max(0, r.right - (p.right - 24)), col = r.width - padR;
    setSlot({ slot: (col - 36) / 4, tail: Math.max(0, padR - 12) });
  }, [shelfRef]);

  const point = useCallback(() => {
    const row = rowRef.current, shelfEl = shelfRef.current;
    const last = row ? [...row.querySelectorAll<HTMLElement>("li.is-bag")].pop() : undefined;
    if (!row || !shelfEl || !last) { setAim(null); return; }
    const R = shelfEl.getBoundingClientRect(), b = last.getBoundingClientRect();
    setAim({ x: (b.left + b.right) / 2 - R.left, y: b.top - R.top, on: row.scrollWidth - row.clientWidth - row.scrollLeft < 4 });
  }, [shelfRef]);

  useLayoutEffect(() => { size(); }, [size, shelf]);
  useEffect(() => { addEventListener("resize", size); return () => removeEventListener("resize", size); }, [size]);
  useEffect(() => {
    const row = rowRef.current;
    if (!row || !slot) return;
    const frame = requestAnimationFrame(() => { row.scrollLeft = row.scrollWidth; point(); });
    return () => cancelAnimationFrame(frame);
  }, [slot, shelf, point]);

  const style = slot ? { "--slot": `${slot.slot.toFixed(2)}px`, "--tail": `${slot.tail.toFixed(2)}px` } as CSSProperties : undefined;
  return <section className="cm-dc-shelf" aria-label="從豆櫃挑一包" ref={shelfRef}>
    {pick && <><Hand thumb style={{ transform: `translate(${pick.x}px, ${pick.y}px)` }} /><Hand style={{ transform: `translate(${pick.x}px, ${pick.y}px)` }} /></>}
    {aim && <>
      <span className="cm-dc-pk" aria-hidden="true" style={{ left: aim.x + 34, top: Math.max(0, aim.y - 84), opacity: aim.on ? 1 : 0 }}>pick one</span>
      <svg className="cm-dc-ar" viewBox="0 0 54 40" aria-hidden="true" style={{ left: aim.x - 6, top: Math.max(0, aim.y - 58), opacity: aim.on ? 1 : 0 }}><path d="M50 4C40 14 28 22 8 32M8 32l9-1.6M8 32l3.6-8.4" /></svg>
    </>}
    <ul className="cm-dc-bags" ref={rowRef} style={style} onScroll={point}>
      {GEAR.map(([name, d]) => <li key={name}><Link className="cm-dc-gear" href="/brew/prepare?returnTo=%2Fdiscover" aria-label={`${name}，直接去沖`}><svg viewBox="0 0 76 104" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d={d} /></svg></Link></li>)}
      {shelf?.map(bean => <li key={bean.id} className="is-bag"><Link data-no-vt className={pick?.id === bean.id ? "is-lift" : undefined} onClick={event => onPick(event, bean.id, prepareHref(bean.id))} href={prepareHref(bean.id)} aria-label={`沖「${bean.name}」`}><BeanBag beanId={bean.id} name={bean.name} /></Link></li>)}
      <li><Link className="cm-dc-add" href="/beans/new" aria-label="加一包豆子"><svg viewBox="0 0 76 104" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path className="bd" d="M10 8 L66 8 L67 16 C70 40 71 70 70 100 C70 102 69 103 67 103 L9 103 C7 103 6 102 6 100 C5 70 6 40 9 16 Z" /><path className="pl" d="M38 47 V65 M29 56 H47" /></svg></Link></li>
    </ul>
    <i className="cm-dc-plank" aria-hidden="true" />
    <Link className="cm-dc-all" href="/collection">豆櫃<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4.4 2.4 8 6 4.4 9.6" /></svg></Link>
  </section>;
}
