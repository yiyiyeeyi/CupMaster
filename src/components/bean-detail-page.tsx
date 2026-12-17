"use client";
import Link from "next/link";
import { TopBar, TopBarIcon } from "./top-bar";
import { useEffect, useState } from "react";
import { CollectionService } from "@/application/collection-service";
import { beanBrews, beanDisplayName, roastAgeDays, roastAgeNote } from "@/domain/beans";
import { beanCopy as copy } from "./bean-copy";
import { cupTrail } from "@/domain/bean-starter";
import { BeanBag } from "./bean-bag";
import { BagPhotoCapture } from "./bag-photo-capture";
import "./cabinet-v46.css";

/** 打開袋子時跳出來的豆子：x、y 位移與旋轉（原型 POPS）。 */
const POPS: Array<[number, number, number]> = [[-70, -90, 200], [-30, -130, -140], [10, -115, 260], [48, -140, -90], [80, -95, 160]];
import { LineChevron } from "./line-chevron";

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

  const trail = cupTrail(beanBrews(bean, state.value.allBeans, state.value.brews)), favourite = trail.find(cup => cup.favourite);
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
      <h2 id="cm-bean-mine-h">沖煮紀錄</h2>
      {state.value.brewWarning ? <p className="cm-cab-sub" role="status">{state.value.brewWarning}</p>
        : <p className="cm-cab-sub">{trail.length ? `沖過 ${trail.length} 次${favourite ? ` · 最喜歡 ${favourite.day} 那杯` : ""}` : "還沒有紀錄"}</p>}
      {!!trail.length && <ol className="cm-bean-trail">{(all ? trail : trail.slice(-4)).map((cup, index) =>
        <li key={cup.brew.id} className={cup.favourite ? "is-best" : undefined} style={{ animationDelay: `${.15 + index * .08}s` }}><Link href={`/journal/${encodeURIComponent(cup.brew.id)}`}>
          <i className="dt">{cup.day}</i>
          <span className="bd"><b>{cup.change}{cup.favourite && <em>最喜歡</em>}</b><span>{cup.feeling}</span><small>{cup.params}</small></span>
        </Link></li>)}</ol>}
      {trail.length > 4 && <button type="button" className="cm-bean-all" aria-expanded={all} onClick={() => setAll(value => !value)}>{all ? "收起" : <>全部 {trail.length} 杯<LineChevron /></>}</button>}
      {favourite && <Link className="cm-bean-again" href={`/brew/prepare?beanId=${id}&sourceBrewId=${encodeURIComponent(favourite.brew.id)}&returnTo=${encodeURIComponent(`/beans/${bean.id}`)}`}>用 {favourite.day} 那杯再沖</Link>}
    </section>

    <div className="cm-bean-acts">
      <Link href="/collection" className="is-put">回豆櫃</Link>
      {/* 原型 v46 cabinet.js：先按一下把袋子打開（豆子跳出來、smells good!），再按一下去準備頁 */}
      {opened ? <Link href={`/brew/prepare?beanId=${id}&returnTo=${encodeURIComponent(`/beans/${bean.id}`)}`} className="is-go">用這包沖</Link>
        : <button type="button" className="is-go" onClick={() => setOpened(true)}>用這包沖</button>}
    </div>
  </main>;
}
