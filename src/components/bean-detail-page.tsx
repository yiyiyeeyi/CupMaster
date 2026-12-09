"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CollectionService } from "@/application/collection-service";
import { beanBrews, beanDisplayName, roastAgeDays, roastAgeNote } from "@/domain/beans";
import { cupHeadline } from "@/domain/quick-tasting";
import { beanCopy as copy } from "./bean-copy";
import { bestStars } from "@/domain/brew-ratings";
import { BeanBag } from "./bean-bag";
import { BagPhotoCapture } from "./bag-photo-capture";
import "./cabinet-v46.css";
import { cupTasteWords } from "@/domain/cup-tasting";

const dayLabel = (at: string) => { const date = new Date(at); return `${date.getMonth() + 1}.${String(date.getDate()).padStart(2, "0")}`; };

/** 拿出來的這包豆子（原型 v46）。 */
export function BeanDetailPage({ beanId }: { beanId: string }) {
  const [service] = useState(() => new CollectionService()), [state, setState] = useState<ReturnType<CollectionService["load"]> | null>(null);
  const [more, setMore] = useState(false), [all, setAll] = useState(false), [today] = useState(() => new Date());
  const reload = () => setState(service.load());
  useEffect(() => {
    const refresh = () => setState(service.load()), timer = setTimeout(refresh, 0);
    window.addEventListener("storage", refresh); window.addEventListener("pageshow", refresh);
    return () => { clearTimeout(timer); window.removeEventListener("storage", refresh); window.removeEventListener("pageshow", refresh); };
  }, [service]);
  const bean = state?.ok ? state.value.beans.find(item => item.id === beanId) : undefined;

  if (!state) return <main className="cm-bean"><p className="cm-cab-sub" role="status">{copy.loading}</p></main>;
  if (!state.ok) return <main className="cm-bean"><p className="cm-cab-alert" role="alert">{state.message} <button type="button" onClick={reload}>{copy.retry}</button></p></main>;
  if (!bean) return <main className="cm-bean"><header className="cm-bean-top"><Link href="/collection">‹ 豆櫃</Link></header><p className="cm-cab-sub" role="status">{copy.missing}</p></main>;

  const records = beanBrews(bean, state.value.allBeans, state.value.brews), best = bestStars(records);
  const name = beanDisplayName(bean), days = roastAgeDays(bean.roastDate, today);
  const profile = [[copy.fields.origin, bean.origin], [copy.fields.farm, bean.farm], [copy.fields.variety, bean.variety], [copy.fields.roastDate, bean.roastDate]].filter((entry): entry is [string, string] => !!entry[1]);
  const extra = [[copy.fields.process, bean.process], [copy.fields.cropYear, bean.cropYear], [copy.fields.altitude, bean.altitude], ["色值", bean.agtron?.toString()], [copy.fields.blend, bean.blend]].filter((entry): entry is [string, string] => !!entry[1]);
  const id = encodeURIComponent(bean.id);

  return <main className="cm-bean">
    <header className="cm-bean-top"><Link href="/collection">‹ 豆櫃</Link><Link href={`/beans/${id}/edit`}>{copy.edit}</Link></header>
    <div className="cm-bean-stage" aria-hidden="true">
      {days !== null && <span className="cm-cab-day">day {days}</span>}
      <BeanBag beanId={bean.id} name={name} className="cm-bean-big" />
      <span className="cm-bean-shelf" />
    </div>
    <BagPhotoCapture beanId={bean.id} />
    <h1 className="cm-bean-name">{name}</h1>
    {(bean.roaster || bean.roastLevel) && <p className="cm-bean-ro">{[bean.roaster, bean.roastLevel].filter(Boolean).join(" · ")}</p>}
    {!!bean.flavors?.length && <p className="cm-bean-flv"><small>風味</small>{bean.flavors.join(" · ")}</p>}
    {(profile.length > 0 || extra.length > 0) && <section className="cm-bean-card" aria-label="這包的資料">
      <dl>{profile.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {extra.length > 0 && <>
        <dl id="cm-bean-extra" hidden={!more}>{extra.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <button type="button" aria-expanded={more} aria-controls="cm-bean-extra" onClick={() => setMore(value => !value)}>{more ? "收起" : "更多 ›"}</button>
      </>}
    </section>}
    {roastAgeNote(days) && <p className="cm-bean-note">{roastAgeNote(days)}</p>}

    <section className="cm-bean-mine" aria-labelledby="cm-bean-mine-h">
      <h2 id="cm-bean-mine-h">這包你沖的</h2>
      {state.value.brewWarning ? <p className="cm-cab-sub" role="status">{state.value.brewWarning}</p>
        : <p className="cm-cab-sub">{records.length ? `沖過 ${records.length} 次${best !== undefined ? ` · 最好的一杯 ${best} 顆星` : ""}` : "還沒沖過，第一杯就從今天開始"}</p>}
      {!!records.length && <ul>{(all ? records : records.slice(0, 3)).map(brew => {
        const words = cupTasteWords(brew.flavorFeedback);
        return <li key={brew.id}><Link href={`/journal/${encodeURIComponent(brew.id)}`}><i>{dayLabel(brew.completedAt ?? brew.updatedAt)}</i><span>{cupHeadline(brew.flavorFeedback?.freeformNotes, words)}</span><small>{brew.recipeSnapshot.title}</small></Link></li>;
      })}</ul>}
      {records.length > 3 && <button type="button" className="cm-bean-all" aria-expanded={all} onClick={() => setAll(value => !value)}>{all ? "只看最近三杯" : `全部 ${records.length} 杯 ›`}</button>}
    </section>

    <div className="cm-bean-acts">
      <Link href="/collection" className="is-put">放回去</Link>
      <Link href={`/brew/prepare?beanId=${id}&returnTo=${encodeURIComponent(`/beans/${bean.id}`)}`} className="is-go">沖這包</Link>
    </div>
  </main>;
}
