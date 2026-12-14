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
  // 最後一格放「加一包」（跟探索豆架一樣的虛線豆袋＋），讓人知道可以再加
  const slots: ((typeof cards)[number] | null)[] = cards.length ? [...cards, null] : [];
  const rows: (typeof slots)[] = [];
  for (let index = 0; index < slots.length; index += 3) rows.push(slots.slice(index, index + 3));

  return <main className="cm-cab">
    <header className="cm-cab-top"><h1>豆櫃</h1><Link className="cm-cab-add" href="/beans/new" aria-label="加一包豆子"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg></Link></header>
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
        <ul className="cm-cab-bags">{row.map(card => {
          if (!card) return <li key="add"><Link className="cm-cab-bag cm-cab-add-slot" href="/beans/new" aria-label="加一包豆子"><span className="cm-cab-slot"><svg viewBox="0 0 76 104" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path className="bd" d="M10 8 L66 8 L67 16 C70 40 71 70 70 100 C70 102 69 103 67 103 L9 103 C7 103 6 102 6 100 C5 70 6 40 9 16 Z" /><path className="pl" d="M38 47 V65 M29 56 H47" /></svg></span></Link></li>;
          const { bean } = card;
          const days = roastAgeDays(bean.roastDate, today), name = beanDisplayName(bean);
          return <li key={bean.id}><Link data-no-vt className={pick?.id === bean.id ? "cm-cab-bag is-lift" : "cm-cab-bag"} onClick={event => pickBag(event, index, bean.id)} href={`/beans/${encodeURIComponent(bean.id)}`} aria-label={`${name}${bean.roaster ? `，${bean.roaster}` : ""}${days !== null ? `，烘焙後第 ${days} 天` : ""}`}>
            <span className="cm-cab-slot"><BeanBag beanId={bean.id} name={name} /></span>
            <span className="cm-cab-day" aria-hidden="true">{days !== null ? `day ${days}` : ""}</span>
            <span className="cm-cab-nm" aria-hidden="true"><b>{name}</b>{[bean.roaster, bean.roastLevel].filter(Boolean).join(" · ")}</span>
          </Link></li>;
        })}</ul>
        <i className="cm-cab-plank" aria-hidden="true" />
      </div>)}
      {!cards.length && !state.value.candidates.length && <Link className="cm-cab-empty" href="/beans/new"><PaperBag name="＋" /><span>加第一包豆子</span></Link>}
    </>}
  </main>;
}
