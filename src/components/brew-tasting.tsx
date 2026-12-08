"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Brew } from "@/domain";
import { BrewService } from "@/application/brew-service";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { QUICK_TASTE_TEXT_MAX, QUICK_TASTE_WORDS, cupHeadline, quickNextTry, quickTasteWordsFrom } from "@/domain/quick-tasting";
import { WebDictationAdapter } from "@/infrastructure/voice";
import "./tasting-v46.css";

type State = { status: "loading" } | { status: "missing"; message: string } | { status: "ready"; brew: Brew; step: "taste" | "end" };

const fmtTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;
const fmtGrams = (value: number) => Number.isInteger(value) ? String(value) : value.toFixed(1);
const service = () => new BrewService(new LocalBrewRepository());

function Underline() {
  return <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><path d="M2 5.2C20 3.6 42 6.4 60 4.4S88 3.4 98 4.6" /></svg>;
}

/** 沖完：先「喝一口」說一句，再到這杯的結尾頁。原型 v46 的 rec2 ＋ end.html。 */
export function BrewTasting({ brewId, edit = false }: { brewId: string; edit?: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "loading" });
  const [text, setText] = useState(""), [words, setWords] = useState<string[]>([]);
  const [saving, setSaving] = useState(false), [notice, setNotice] = useState<string | null>(null);
  const [listening, setListening] = useState(false), [heard, setHeard] = useState("");
  const [shown, setShown] = useState(0);
  const lock = useRef(false), dictation = useRef<WebDictationAdapter | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const read = service().getFlavorFeedback(brewId);
      if (!read.ok) { setState({ status: "missing", message: read.message }); return; }
      if (read.brew.executionStatus !== "completed") { router.replace(`/brew/${encodeURIComponent(brewId)}`); return; }
      setText(read.value?.freeformNotes ?? "");
      setWords(quickTasteWordsFrom(read.value));
      setState({ status: "ready", brew: read.brew, step: !edit && (read.brew.feedbackStatus === "completed" || read.brew.feedbackStatus === "skipped") ? "end" : "taste" });
    }, 0);
    return () => clearTimeout(timer);
  }, [brewId, edit, router]);

  const step = state.status === "ready" ? state.step : null;
  useEffect(() => {
    if (!step) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers = reduce ? [setTimeout(() => setShown(2), 0)] : [setTimeout(() => setShown(1), 400), setTimeout(() => setShown(2), step === "taste" ? 1600 : 900)];
    return () => { timers.forEach(clearTimeout); setShown(0); };
  }, [step]);
  useEffect(() => () => dictation.current?.dispose(), []);

  if (state.status === "loading") return <main className="cm-taste-page"><p className="cm-taste-status" role="status">正在讀取這一杯…</p></main>;
  if (state.status === "missing") return <main className="cm-taste-page"><div className="cm-taste-status"><h1>找不到這一杯</h1><p>{state.message}</p><Link href="/journal">回日誌</Link></div></main>;

  const { brew } = state, plan = brew.brewPlan, snapshot = brew.recipeSnapshot;
  const bean = brew.recordDetails?.bean?.name ?? snapshot.bean?.name ?? plan.beanMetadata?.name ?? null;
  const used = brew.actualTotalTimeSeconds;
  const meta = [bean ? `${bean} × ${snapshot.title}` : snapshot.title, `${used == null ? "—" : fmtTime(used)}（目標 ${fmtTime(plan.expectedTotalTime)}）`, `${fmtGrams(plan.coffeeDose.value)} g / ${fmtGrams(plan.waterTotal.value)} g`].join(" · ");

  const toggleWord = (word: string) => setWords(current => current.includes(word) ? current.filter(item => item !== word) : [...current, word]);
  const toggleMic = () => {
    if (listening) { dictation.current?.stop(); return; }
    dictation.current ??= new WebDictationAdapter(said => { setText(current => (current ? `${current}，${said}` : said).slice(0, QUICK_TASTE_TEXT_MAX)); setHeard("聽到了，可以再改"); }, () => setListening(false));
    if (!dictation.current.supported) { setHeard("這個瀏覽器不能用說的，請直接打字。"); return; }
    const started = dictation.current.start();
    setListening(started); setHeard(started ? "在聽…" : "麥克風沒有打開，請直接打字。");
  };
  const finishTasting = (skip: boolean) => {
    if (lock.current) return;
    lock.current = true; setSaving(true); setNotice(null);
    const result = skip ? (brew.feedbackStatus !== "skipped" && brew.feedbackStatus !== "completed" ? service().skipFlavorFeedback(brew.id) : { ok: true as const, value: brew }) : service().saveQuickTasting(brew.id, { text, words });
    lock.current = false; setSaving(false);
    if (!result.ok) { setNotice("沒有存成功，內容還在，請再按一次。"); return; }
    dictation.current?.stop();
    setState({ status: "ready", brew: result.value, step: "end" });
  };

  const saidText = brew.flavorFeedback?.freeformNotes, savedWords = quickTasteWordsFrom(brew.flavorFeedback);
  const next = quickNextTry(savedWords);
  const when = new Date(brew.completedAt ?? brew.updatedAt).toLocaleString("zh-TW", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
  const again = `/brew/prepare?sourceBrewId=${encodeURIComponent(brew.id)}`;

  return <main className="cm-taste-page">
    <section className={`cm-taste cm-taste-${state.step}`} data-shown={shown} aria-labelledby="cm-taste-h">
      <div className="cm-taste-bg" aria-hidden="true"><Image src="/images/prepare-cover.jpg" alt="" fill priority unoptimized sizes="440px" /></div>
      <div className="cm-taste-shade" aria-hidden="true" />
      {state.step === "taste" ? <>
        <div className="cm-taste-top cm-taste-a1"><button type="button" onClick={() => finishTasting(true)} disabled={saving}>先跳過</button></div>
        <div className="cm-taste-body">
          <div className="cm-taste-sp" />
          <div className="cm-taste-a1">
            <h1 id="cm-taste-h" className="cm-taste-big">喝一口。</h1>
            <p className="cm-taste-meta">{meta}</p>
          </div>
          <div className="cm-taste-a2">
            <div className="cm-taste-say">
              <label className="cm-taste-sr" htmlFor="cm-taste-text">這杯喝起來怎麼樣？</label>
              <textarea id="cm-taste-text" rows={2} maxLength={QUICK_TASTE_TEXT_MAX} placeholder="這杯喝起來怎麼樣？" enterKeyHint="done" value={text} onChange={event => setText(event.target.value)} />
              <button type="button" className="cm-taste-mic" aria-pressed={listening} aria-label={listening ? "停止聽" : "用說的"} onClick={toggleMic}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="7.4" y="2.6" width="5.2" height="9.6" rx="2.6" /><path d="M4.6 9.6a5.4 5.4 0 0 0 10.8 0M10 15v2.6" /></svg>
              </button>
            </div>
            <p className="cm-taste-heard" role="status">{heard}</p>
            <p className="cm-taste-hint" id="cm-taste-words">或選幾個感覺，都不選也可以</p>
            <div className="cm-taste-words" role="group" aria-labelledby="cm-taste-words">
              {QUICK_TASTE_WORDS.map(({ word }) => <button type="button" key={word} aria-pressed={words.includes(word)} onClick={() => toggleWord(word)}>{word}<Underline /></button>)}
            </div>
            {notice && <p className="cm-taste-notice" role="alert">{notice}</p>}
          </div>
        </div>
        <button type="button" className="cm-taste-save cm-taste-a2" onClick={() => finishTasting(false)} disabled={saving}>{saving ? "存起來…" : "存起來"}</button>
      </> : <>
        <div className="cm-taste-top cm-taste-a1">
          <Link href="/journal" aria-label="回日誌" className="cm-taste-icon"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5" /></svg></Link>
          <span />
          <Link href={again} className="cm-taste-chip">再沖一杯 ›</Link>
          <Link href="/" aria-label="回首頁" className="cm-taste-icon"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 9.2 10 3.8l6.5 5.4V16a.8.8 0 0 1-.8.8h-3.4v-4.6H7.7v4.6H4.3a.8.8 0 0 1-.8-.8Z" /></svg></Link>
        </div>
        <div className="cm-taste-body">
          <div className="cm-taste-sp" />
          <div className="cm-taste-a1">
            <p className="cm-taste-meta">{when}{bean ? ` · ${bean}` : ""}</p>
            <h1 id="cm-taste-h" className="cm-taste-head">{cupHeadline(saidText, savedWords)}</h1>
            {saidText && cupHeadline(saidText, []) !== saidText && <p className="cm-taste-quote">「{saidText}」</p>}
            {!!savedWords.length && <p className="cm-taste-tags">{savedWords.join(" · ")}</p>}
          </div>
          <div className="cm-taste-a2">
            <div className="cm-taste-rule" aria-hidden="true" />
            <p className="cm-taste-k">下一杯</p>
            <h2 className="cm-taste-next">{next.title}</h2>
            <p className="cm-taste-sub">{next.detail}</p>
            <p className="cm-taste-sub">{meta}</p>
            {brew.feedbackStatus === "skipped" && <button type="button" className="cm-taste-link" onClick={() => setState({ status: "ready", brew, step: "taste" })}>補一句這杯的味道</button>}
            <div className="cm-taste-rule" aria-hidden="true" />
          </div>
        </div>
        <Link href={`/journal?new=${encodeURIComponent(brew.id)}`} className="cm-taste-save cm-taste-ghost cm-taste-a2">收進日誌</Link>
      </>}
    </section>
  </main>;
}
