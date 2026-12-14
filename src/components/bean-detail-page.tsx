"use client";
import Link from "next/link";
import { TopBar, TopBarIcon } from "./top-bar";
import { useEffect, useState } from "react";
import { CollectionService } from "@/application/collection-service";
import { beanBrews, beanDisplayName, roastAgeDays, roastAgeNote } from "@/domain/beans";
import { cupHeadline } from "@/domain/quick-tasting";
import { beanCopy as copy } from "./bean-copy";
import { bestStars } from "@/domain/brew-ratings";
import { BeanBag } from "./bean-bag";
import { BagPhotoCapture } from "./bag-photo-capture";
import "./cabinet-v46.css";

/** 打開袋子時跳出來的豆子：x、y 位移與旋轉（原型 POPS）。 */
const POPS: Array<[number, number, number]> = [[-70, -90, 200], [-30, -130, -140], [10, -115, 260], [48, -140, -90], [80, -95, 160]];
import { cupTasteWords } from "@/domain/cup-tasting";
import { LineChevron } from "./line-chevron";

const dayLabel = (at: string) => { const date = new Date(at); return `${date.getMonth() + 1}.${String(date.getDate()).padStart(2, "0")}`; };

/** 拿出來的這包豆子（原型 v46）。 */
export function BeanDetailPage({ beanId }: { beanId: string }) {
  const [service] = useState(() => new CollectionService()), [state, setState] = useState<ReturnType<CollectionService["load"]> | null>(null);
  const [more, setMore] = useState(false), [all, setAll] = useState(false), [opened, setOpened] = useState(false), [today] = useState(() => new Date());
  const reload = () => setState(service.load());
  useEffect(() => {
    const refresh = () => setState(service.load()), timer = setTimeout(refresh, 0);
    window.addEventListener("storage", refresh); window.addEventListener("pageshow", refresh);
    return () => { clearTimeout(timer); window.removeEventListener("storage", refresh); window.removeEventListener("pageshow", refresh); };
  }, [service]);
  const bean = state?.ok ? state.value.beans.find(item => item.id === beanId) : undefined;

  if (!state) return <main className="cm-bean"><p className="cm-cab-sub" role="status">{copy.loading}</p></main>;
  if (!state.ok) return <main className="cm-bean"><p className="cm-cab-alert" role="alert">{state.message} <button type="button" onClick={reload}>{copy.retry}</button></p></main>;
  if (!bean) return <main className="cm-bean"><TopBar back={{ href: "/collection", label: "回豆櫃" }} /><p className="cm-cab-sub" role="status">{copy.missing}</p></main>;

  const records = beanBrews(bean, state.value.allBeans, state.value.brews), best = bestStars(records);
  const name = beanDisplayName(bean), days = roastAgeDays(bean.roastDate, today);
  const profile = [[copy.fields.origin, bean.origin], [copy.fields.farm, bean.farm], [copy.fields.variety, bean.variety], [copy.fields.roastDate, bean.roastDate]].filter((entry): entry is [string, string] => !!entry[1]);
  const extra = [[copy.fields.process, bean.process], [copy.fields.cropYear, bean.cropYear], [copy.fields.altitude, bean.altitude], ["色值", bean.agtron?.toString()], [copy.fields.blend, bean.blend]].filter((entry): entry is [string, string] => !!entry[1]);
  const id = encodeURIComponent(bean.id);

  return <main className="cm-bean">
    <TopBar back={{ href: "/collection", label: "回豆櫃" }} title={name}><Link href={`/beans/${id}/edit`} className="cm-tb-btn" aria-label={copy.edit}>{TopBarIcon.edit}</Link></TopBar>
    <div className={opened ? "cm-bean-stage is-open" : "cm-bean-stage"} aria-hidden="true">
      {days !== null && <span className="cm-cab-day">day {days}</span>}
      <span className="cm-bean-smell">smells good!</span>
      <BeanBag beanId={bean.id} name={name} className="cm-bean-big" />
      {opened && POPS.map(([x, y, turn], index) => <svg key={index} className="cm-bean-pop" viewBox="0 0 14 10" style={{ ["--x" as string]: x, ["--y" as string]: y, ["--r" as string]: `${turn}deg`, animationDelay: `${.5 + index * .06}s` }}><ellipse cx="7" cy="5" rx="6" ry="4.2" fill="#3B2E26" /><path d="M3 5c2-1 6 1 8 0" stroke="#2A1F17" strokeWidth=".8" fill="none" /></svg>)}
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
        <button type="button" aria-expanded={more} aria-controls="cm-bean-extra" onClick={() => setMore(value => !value)}>{more ? "收起" : <>更多<LineChevron /></>}</button>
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
      {records.length > 3 && <button type="button" className="cm-bean-all" aria-expanded={all} onClick={() => setAll(value => !value)}>{all ? "只看最近三杯" : <>全部 {records.length} 杯<LineChevron /></>}</button>}
    </section>

    <div className="cm-bean-acts">
      <Link href="/collection" className="is-put">放回去</Link>
      {/* 原型 v46 cabinet.js：先按一下把袋子打開（豆子跳出來、smells good!），再按一下去準備頁 */}
      {opened ? <Link href={`/brew/prepare?beanId=${id}&returnTo=${encodeURIComponent(`/beans/${bean.id}`)}`} className="is-go">去沖煮前 →</Link>
        : <button type="button" className="is-go" onClick={() => setOpened(true)}>沖這包</button>}
    </div>
  </main>;
}
