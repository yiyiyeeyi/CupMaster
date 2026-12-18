"use client";
import { brewAgainHref, isFreeBrew } from "@/domain/free-brew";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Brew } from "@/domain";
import { groupJournal } from "@/domain/journal";
import { journalDateKey } from "@/domain/journal";
import { journalTimeOfDay, journalWeeks } from "@/domain/journal-week";
import { cupHeadline, nextTryFromFeedback } from "@/domain/quick-tasting";
import type { SavedBrewPreparation } from "@/domain/brew-preparation";
import { JournalService } from "@/application/journal-service";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { LocalBrewPreparationRepository } from "@/repositories/local-brew-preparation-repository";
import { HandNote } from "../../design/base-ui/components/Cupmaster";
import { BeanBag } from "./bean-bag";
import { CupPicture, useBrewPhoto } from "./cup-picture";
import { flyIntoJournal } from "./journal-fly";
import { journalCopy as copy } from "./journal-copy";
import "./journal-v46.css";
import styles from "./brew-return-dialog.module.css";
import { cupTasteWords } from "@/domain/cup-tasting";

const WEEKDAY = ["日", "一", "二", "三", "四", "五", "六"];
const at = (brew: Brew) => brew.completedAt ?? brew.updatedAt;
const beanOf = (brew: Brew) => brew.recordDetails?.bean?.name ?? brew.recipeSnapshot.bean?.name ?? brew.brewPlan.beanMetadata?.name ?? null;
const cupTitle = (brew: Brew) => { const bean = beanOf(brew); return bean ? `${bean} × ${brew.recipeSnapshot.title}` : brew.recipeSnapshot.title; };
const dayLabel = (date: Date) => `${date.getMonth() + 1}.${String(date.getDate()).padStart(2, "0")}`;

function DayBags({ brews }: { brews: Brew[] }) {
  return <span className="cm-jr-bags" aria-hidden="true">{brews.slice(0, 2).map(brew => <BeanBag key={brew.id} beanId={brew.beanId} name="" />)}{brews.length > 2 && <em>+{brews.length - 2}</em>}</span>;
}

/** 日誌：一週的小月曆、下一杯一句話、一天一篇（原型 v46）。 */
/** 一篇的大照片（沖煮時鏡頭取的）；沒有就留灰底，豆袋站在右下角。 */
function EntryPhoto({ brewId }: { brewId: string }) {
  const photo = useBrewPhoto(brewId);
  // eslint-disable-next-line @next/next/no-img-element -- 手機本機的 blob 圖，不經 next/image。
  return photo ? <img className="cm-cup-photo" src={photo} alt="" /> : null;
}

export function JournalHome() {
  const search = useSearchParams(), fresh = search.get("new");
  const [service] = useState(() => new JournalService(new LocalBrewRepository(), new LocalBrewPreparationRepository()));
  const [data, setData] = useState<ReturnType<JournalService["load"]> | null>(null);
  const [deleting, setDeleting] = useState<SavedBrewPreparation | null>(null), [deleteError, setDeleteError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [view, setView] = useState<"list" | "grid">("list"), [weekIndex, setWeekIndex] = useState(3), [picked, setPicked] = useState<string | null>(null), [hint, setHint] = useState("");
  const weekRail = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null), deleteButton = useRef<HTMLButtonElement | null>(null);
  function reload() { setData(service.load()); setNow(new Date()); }
  useEffect(() => {
    function refresh() { if (document.visibilityState === "visible") { setData(service.load()); setNow(new Date()); } }
    const timer = window.setTimeout(refresh, 0), tick = window.setInterval(() => setNow(new Date()), 30_000);
    document.addEventListener("visibilitychange", refresh); window.addEventListener("pageshow", refresh); window.addEventListener("storage", refresh);
    return () => { window.clearTimeout(timer); window.clearInterval(tick); document.removeEventListener("visibilitychange", refresh); window.removeEventListener("pageshow", refresh); window.removeEventListener("storage", refresh); };
  }, [service]);
  useEffect(() => { if (deleting) dialog.current?.showModal(); else dialog.current?.close(); }, [deleting]);
  const loaded = data !== null;
  useEffect(() => {
    if (!loaded || !fresh) return;
    const entry = document.getElementById(`cup-${fresh}`), photo = entry?.querySelector<HTMLElement>(".cm-jr-ph");
    if (entry && photo) {
      entry.scrollIntoView({ behavior: "auto", block: "center" });
      if (flyIntoJournal(fresh, photo)) { photo.style.animation = "none"; return; }
    }
    const timer = window.setTimeout(() => entry?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 500);
    return () => window.clearTimeout(timer);
  }, [loaded, fresh]);
  useEffect(() => { const rail = weekRail.current; if (rail) rail.scrollLeft = rail.scrollWidth; }, [loaded]);
  function closeDialog() { setDeleting(null); setDeleteError(null); deleteButton.current?.focus(); }
  function remove() {
    if (!deleting) return;
    const result = service.remove(deleting.id);
    if (!result.ok) { setDeleteError(result.message); return; }
    closeDialog(); reload();
  }

  const cups = data ? groupJournal(data.brews, [], "completed").flatMap(group => group.items).flatMap(item => item.kind === "completed" ? [item.brew] : []) : [];
  const preparations = data?.preparations ?? [];
  const weeks = journalWeeks(now, cups.map(at)), shownWeek = weeks[weekIndex] ?? weeks[weeks.length - 1];
  const weekCount = shownWeek.reduce((sum, day) => sum + day.count, 0);
  const byDay = new Map<string, Brew[]>();
  for (const brew of cups) { const key = journalDateKey(at(brew)); byDay.set(key, [...(byDay.get(key) ?? []), brew]); }
  const latest = cups[0];

  function nextLine(brew: Brew) {
    if (isFreeBrew(brew)) return "再自己沖一杯。";
    const next = nextTryFromFeedback(brew.flavorFeedback);
    if (next.title !== "照這樣再沖一次") return `${next.title.replace(/^下次/, "")}，其餘不變。`;
    const done = new Date(at(brew)), yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
    const when = brew.id === fresh ? "剛剛" : done.toDateString() === now.toDateString() ? `今天${journalTimeOfDay(done).split(" ")[0]}` : done.toDateString() === yesterday.toDateString() ? `昨天${journalTimeOfDay(done).split(" ")[0]}` : dayLabel(done);
    return `沿用${when}的沖法。`;
  }

  function entry(brew: Brew) {
    const done = new Date(at(brew)), words = cupTasteWords(brew.flavorFeedback), said = brew.flavorFeedback?.freeformNotes;
    const next = nextTryFromFeedback(brew.flavorFeedback), isNew = brew.id === fresh;
    return <article className={`cm-jr-entry${isNew ? " is-new" : ""}${picked === journalDateKey(at(brew)) ? " is-picked" : ""}`} key={brew.id} id={`cup-${brew.id}`} data-day={journalDateKey(at(brew))}>
      <div className="cm-jr-dh"><i>{dayLabel(done)}</i><span>週{WEEKDAY[done.getDay()]} · {journalTimeOfDay(done)}</span>{isNew && <HandNote className="cm-jr-new">just now</HandNote>}</div>
      <Link className="cm-jr-ph" href={`/journal/${encodeURIComponent(brew.id)}`} aria-label={`打開 ${dayLabel(done)} 這一杯`}>
        <EntryPhoto brewId={brew.id} />
        <span className="cm-jr-still"><BeanBag beanId={brew.beanId} name={beanOf(brew) ?? ""} /></span>
      </Link>
      {next.title !== "照這樣再沖一次" && <HandNote lang="zh" className="cm-jr-nx">{next.title}</HandNote>}
      <p className="cm-jr-q">{cupHeadline(said, words)}</p>
      {said && cupHeadline(said, []) !== said && <p className="cm-jr-n">{said}</p>}
      <div className="cm-jr-m"><span>{cupTitle(brew)}</span>{!!words.length && <span>{words.join(" · ")}</span>}</div>
    </article>;
  }

  function onWeekScroll() {
    const rail = weekRail.current; if (!rail) return;
    const index = Math.round(rail.scrollLeft / rail.clientWidth);
    if (index !== weekIndex) setWeekIndex(index);
  }
  function pickDay(key: string, count: number) {
    if (!count) { setHint("那天沒有沖"); window.setTimeout(() => setHint(""), 1800); return; }
    setPicked(key); setView("list");
    window.setTimeout(() => document.querySelector(`.cm-jr-entry[data-day="${key}"]`)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 60);
  }
  function grid() {
    let month = -1;
    return <div className="cm-jr-grid">{cups.map(brew => {
      const done = new Date(at(brew)), head = done.getMonth() !== month ? <p className="cm-jr-gm" key={`m-${brew.id}`}>{done.getMonth() + 1} 月</p> : null;
      month = done.getMonth();
      return [head, <Link key={brew.id} className="cm-jr-t" href={`/journal/${encodeURIComponent(brew.id)}`} aria-label={`打開 ${dayLabel(done)} 這一杯`}><span className="cm-jr-tp"><CupPicture brewId={brew.id} beanId={brew.beanId} bean={beanOf(brew) ?? ""} /></span><i>{dayLabel(done)}</i></Link>];
    })}</div>;
  }

  return <main className="cm-jr">
    <header className="cm-jr-top"><h1>日誌</h1><span key={shownWeek[6].date.getMonth()}>{shownWeek[6].date.getMonth() + 1} 月</span></header>
    <p className="cm-jr-sub" aria-live="polite">{weekIndex === weeks.length - 1 ? "這週" : `${shownWeek[0].date.getMonth() + 1}/${shownWeek[0].day} 那週`}沖了 {weekCount} 杯</p>
    <div className="cm-jr-wk" ref={weekRail} onScroll={onWeekScroll} aria-label="一週一週的小月曆，左右滑看前幾週">
      {weeks.map((week, index) => <ol className="cm-jr-week" key={week[0].key} aria-label={index === weeks.length - 1 ? "這週" : `${week[0].date.getMonth() + 1}/${week[0].day} 那週`}>
        {week.map(day => { const brews = byDay.get(day.key) ?? [];
          return <li key={day.key}><button type="button" disabled={day.future} onClick={() => pickDay(day.key, brews.length)} className={`cm-jr-day${day.future ? " is-future" : ""}${day.today ? " is-today" : ""}${picked === day.key ? " is-sel" : ""}`} aria-label={`${day.date.getMonth() + 1} 月 ${day.day} 日，${brews.length ? `沖了 ${brews.length} 杯` : "沒有沖"}`}>
            <small aria-hidden="true">{day.weekday}</small><b aria-hidden="true">{day.day}</b>
            {brews.length ? <DayBags brews={brews} /> : day.today ? <span className="cm-jr-todaybag" aria-hidden="true"><svg viewBox="0 0 100 130"><path d="M4 6H96V128H4Z" /></svg></span> : <span className="cm-jr-dot" aria-hidden="true" />}
          </button></li>; })}
      </ol>)}
    </div>
    <p className="cm-jr-hint" role="status">{hint}</p>

    {data?.brewError && <p className="cm-jr-alert" role="alert">{data.brewError} <button type="button" onClick={reload}>{copy.retry}</button></p>}
    {data?.preparationError && <p className="cm-jr-alert" role="alert">{data.preparationError} <button type="button" onClick={reload}>{copy.retry}</button></p>}

    {latest && <section className="cm-jr-next" aria-label="下一杯">
      <small>下一杯</small><p>{nextLine(latest)}</p><span>{cupTitle(latest)}</span>
      <Link href={brewAgainHref(latest)}>再沖一次</Link>
    </section>}

    {!!preparations.length && <section className="cm-jr-sec" aria-labelledby="cm-jr-prep-h">
      <div className="cm-jr-sec-h"><h2 id="cm-jr-prep-h">下次想沖</h2></div>
      <ul className="cm-jr-preps">{preparations.map(entry => {
        const href = `/brew/prepare?preparationId=${encodeURIComponent(entry.id)}`;
        return <li key={entry.id}><Link href={href}>
          {/* 還沒沖：虛線豆袋（跟豆架上「加一包」同一個筆觸）＋「還沒沖」小膠囊，跟沖過的杯分開 */}
          <svg className="cm-jr-prep-bag" viewBox="0 0 76 104" aria-hidden="true"><path d="M10 8 L66 8 L67 16 C70 40 71 70 70 100 C70 102 69 103 67 103 L9 103 C7 103 6 102 6 100 C5 70 6 40 9 16 Z" /></svg>
          <span className="cm-jr-prep-t"><b>{entry.snapshot.title}</b><em>還沒沖</em></span>
          <span>{[entry.snapshot.bean?.name, `${entry.snapshot.doseGrams.value} g / ${entry.snapshot.totalWaterGrams.value} g`].filter(Boolean).join(" · ")}</span></Link>
          <button type="button" onClick={event => { deleteButton.current = event.currentTarget; setDeleting(entry); setDeleteError(null); }} aria-label={`刪除 ${entry.snapshot.title}`}>{copy.remove}</button></li>;
      })}</ul>
    </section>}

    <section className="cm-jr-sec" aria-labelledby="cm-jr-all-h">
      <div className="cm-jr-sec-h"><h2 id="cm-jr-all-h">每一杯</h2>{!!cups.length && <div className="cm-jr-vw" role="group" aria-label="排序">
        <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>清單</button><button type="button" aria-pressed={view === "grid"} onClick={() => setView("grid")}>方格</button></div>}</div>
      {!data ? <p className="cm-jr-empty" role="status">{copy.loading}</p>
        : cups.length ? (view === "list" ? cups.map(entry) : grid())
        : <div className="cm-jr-empty"><p>還沒有紀錄。</p><Link href="/brew/prepare">去沖一杯 →</Link></div>}
      {!!cups.length && <p className="cm-jr-end">{copy.localNotice}</p>}
    </section>

    <dialog ref={dialog} className={styles.dialog} aria-labelledby="preparation-delete-question" onCancel={closeDialog}>
      <p id="preparation-delete-question">{copy.deleteQuestion}</p>{deleting && <p>{deleting.snapshot.title}</p>}{deleteError && <p role="alert">{deleteError}</p>}
      <div className={styles.actions}><button className="secondary-button" type="button" onClick={closeDialog}>{copy.cancel}</button><button className="primary-button" type="button" onClick={remove}>{copy.remove}</button></div>
    </dialog>
  </main>;
}
