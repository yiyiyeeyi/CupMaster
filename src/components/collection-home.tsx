"use client";
import Link from "next/link";
import { useEffect, useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { CollectionService } from "@/application/collection-service";
import { beanDisplayName, roastAgeDays } from "@/domain/beans";
import { beanCopy as copy } from "./bean-copy";
import { PaperBag } from "./paper-bag";
import { BeanBag } from "./bean-bag";
import { Hand } from "./pick-hand";
import "./cabinet-v46.css";

/** 拿豆袋時那一排往上多留的空間，讓手從上面伸下來（跟 .cm-cab-row.is-picking 一致）。 */
const PICK_ROOM = 220;

/** 豆櫃：層板上的豆袋，點一包就拿出來（原型 v46）。 */
export function CollectionHome() {
  const [service] = useState(() => new CollectionService()), [state, setState] = useState<ReturnType<CollectionService["load"]> | null>(null);
  const [selected, setSelected] = useState<string[]>([]), [error, setError] = useState<string | null>(null);
  const [today] = useState(() => new Date());
  const router = useRouter(), [pick, setPick] = useState<{ row: number; id: string; x: number; y: number } | null>(null);
  /** 原型 v46 cabinet.js pick()：線條手伸下來捏起那包，帶上去，再打開那包。減少動態時直接過去。 */
  function pickBag(event: MouseEvent<HTMLAnchorElement>, row: number, id: string) {
    const rowBox = event.currentTarget.closest(".cm-cab-row")?.getBoundingClientRect(), bag = event.currentTarget.querySelector(".cm-cab-slot")?.getBoundingClientRect();
    if (!rowBox || !bag || pick || window.matchMedia("(prefers-reduced-motion: reduce)").matches || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    const href = event.currentTarget.getAttribute("href") ?? "/collection";
    setPick({ row, id, x: bag.left - rowBox.left + bag.width / 2 - 56 * .63, y: bag.top - rowBox.top + PICK_ROOM + 46 - 208 });
    router.prefetch(href);
    setTimeout(() => router.push(href), 1150);
  }
  const reload = () => setState(service.load());
  useEffect(() => {
    const refresh = () => setState(service.load()), timer = setTimeout(refresh, 0);
    window.addEventListener("storage", refresh); window.addEventListener("pageshow", refresh);
    return () => { clearTimeout(timer); window.removeEventListener("storage", refresh); window.removeEventListener("pageshow", refresh); };
  }, [service]);
  function confirm(skip = false) { const result = service.confirmImport(skip ? [] : selected); if (!result.ok) setError(result.message); else { setError(null); setSelected([]); reload(); } }

  const cards = state?.ok ? state.value.cards : [];
  const rows: (typeof cards)[] = [];
  for (let index = 0; index < cards.length; index += 3) rows.push(cards.slice(index, index + 3));

  return <main className="cm-cab">
    <header className="cm-cab-top"><h1>豆櫃</h1><Link href="/beans/new">＋ 加一包</Link></header>
    <p className="cm-cab-sub">{cards.length ? `${cards.length} 包豆子，點一包就拿出來沖` : "把手邊的豆子放上來，沖的時候一點就好"}</p>
    {!state ? <p className="cm-cab-sub" role="status">正在讀取豆櫃…</p> : !state.ok ? <p className="cm-cab-alert" role="alert">{state.message} <button type="button" onClick={reload}>{copy.retry}</button></p> : <>
      {error && <p className="cm-cab-alert" role="alert">{error}</p>}
      {state.value.brewWarning && <p className="cm-cab-sub" role="status">{state.value.brewWarning}</p>}
      {state.value.pending.map(bean => <p className="cm-cab-alert" role="status" key={bean.id}>豆子已刪除，部分連結還沒解除。<button type="button" onClick={() => { const result = service.retryUnlink(bean.id); if (!result.ok) setError(result.message); else { setError(null); reload(); } }}>{copy.retry}</button></p>)}

      {state.value.candidates.length > 0 && <section className="cm-cab-import" aria-labelledby="cm-cab-import-h">
        <h2 id="cm-cab-import-h">{copy.importTitle}</h2><p>{copy.importBody}</p>
        <ul>{state.value.candidates.map(item => <li key={item.key}><label><input type="checkbox" checked={selected.includes(item.key)} onChange={() => setSelected(current => current.includes(item.key) ? current.filter(key => key !== item.key) : [...current, item.key])} /><span>{item.input.name}{item.input.roaster && <small> · {item.input.roaster}</small>}</span></label></li>)}</ul>
        <div className="cm-cab-import-acts">
          <button type="button" onClick={() => setSelected(state.value.candidates.map(item => item.key))}>{copy.all}</button>
          <button type="button" onClick={() => confirm(true)}>{copy.skip}</button>
          <button type="button" className="is-main" disabled={!selected.length} onClick={() => confirm()}>{copy.import}</button>
        </div>
      </section>}

      {rows.map((row, index) => <div className={pick?.row === index ? "cm-cab-row is-picking" : "cm-cab-row"} key={index}>
        {pick?.row === index && <><Hand thumb style={{ transform: `translate(${pick.x}px, ${pick.y}px)` }} /><Hand style={{ transform: `translate(${pick.x}px, ${pick.y}px)` }} /></>}
        <ul className="cm-cab-bags">{row.map(({ bean, count }) => {
          const days = roastAgeDays(bean.roastDate, today), name = beanDisplayName(bean);
          return <li key={bean.id}><Link data-no-vt className={pick?.id === bean.id ? "cm-cab-bag is-lift" : "cm-cab-bag"} onClick={event => pickBag(event, index, bean.id)} href={`/beans/${encodeURIComponent(bean.id)}`} aria-label={`${name}${bean.roaster ? `，${bean.roaster}` : ""}${days !== null ? `，烘焙後第 ${days} 天` : ""}`}>
            <span className="cm-cab-slot"><BeanBag beanId={bean.id} name={name} /></span>
            <span className="cm-cab-day" aria-hidden="true">{days !== null ? `day ${days}` : ""}</span>
            <span className="cm-cab-nm" aria-hidden="true"><b>{name}</b>{[bean.roaster, count ? `沖過 ${count} 次` : null].filter(Boolean).join(" · ")}</span>
          </Link></li>;
        })}</ul>
        <svg className="cm-cab-plank" viewBox="0 0 340 16" preserveAspectRatio="none" aria-hidden="true"><path d="M0 5C40 3.6 90 6 140 4.4S240 3 300 5.2 336 4 340 5V12C300 13.4 250 11 190 12.6S80 13.6 40 11.8 6 12.6 0 12Z" /></svg>
      </div>)}
      {!cards.length && !state.value.candidates.length && <Link className="cm-cab-empty" href="/beans/new"><PaperBag name="＋" /><span>加第一包豆子</span></Link>}
      <p className="cm-cab-foot">沒有豆子也可以沖，準備頁不選豆子就好。</p>
    </>}
  </main>;
}
