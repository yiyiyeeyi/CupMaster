"use client";
import { useBrewPhoto } from "./cup-picture";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Brew } from "@/domain";
import { BrewService } from "@/application/brew-service";
import { brewAgainHref, brewNumbers, isFreeBrew } from "@/domain/free-brew";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { BeanBag } from "./bean-bag";
import { CoolLater } from "./cooled-tasting";
import { rememberFlyFrom } from "./journal-fly";
import { QrSlip, ShareCards, shareCupLink } from "./share-cards";
import { shareCupData } from "./share-cup-data";
import { QUICK_TASTE_TEXT_MAX, QUICK_TASTE_WORDS, cupHeadline, nextTryFromFeedback, quickTasteWordsFrom } from "@/domain/quick-tasting";
import { WebDictationAdapter } from "@/infrastructure/voice";
import { guidedDiary, guidedWords, type CooledTasting as CooledTastingValue, type CuppingSheet, type GuidedTasting } from "@/domain/cup-tasting";
import { CupAndServer, CuppingChange, pourCup, TastingGuide, TastingPick, TastingSheet } from "./tasting-modes";
import { useAuth } from "./auth-provider";
import { useCupSharing } from "./share-cup-toggle";
import "./tasting-v46.css";

type State = { status: "loading" } | { status: "missing"; message: string } | { status: "ready"; brew: Brew; step: Step };
type Step = "pick" | "guide" | "taste" | "sheet" | "end";

const fmtTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;
const fmtGrams = (value: number) => Number.isInteger(value) ? String(value) : value.toFixed(1);
const service = () => new BrewService(new LocalBrewRepository());

function Underline() {
  return <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><path d="M2 5.2C20 3.6 42 6.4 60 4.4S88 3.4 98 4.6" /></svg>;
}

/** 喝一口（沒開鏡頭）：分享壺倒一杯到杯子裡；點一下再倒一次（原型 live.js .cup0.pour）。 */
function PourOnce() {
  const [svg, setSvg] = useState<SVGSVGElement | null>(null), [run, setRun] = useState(0);
  useEffect(() => {
    if (!svg) return;
    const sfl = svg.querySelector<SVGGElement>(".sfl"), cfl = svg.querySelector<SVGGElement>(".cfl");
    if (!run && sfl && cfl) { sfl.style.transform = "translateY(0)"; cfl.style.transform = "translateY(40px)"; }
    const timer = setTimeout(() => pourCup(svg, { s: 0, c: 40 }, { s: 20, c: 0 }), run ? 0 : 1100);
    return () => clearTimeout(timer);
  }, [svg, run]);
  return <button type="button" className="cm-taste-pour" aria-label="再倒一次" onClick={() => setRun(n => n + 1)}><CupAndServer ids="tp" svgRef={setSvg} /></button>;
}

/** 沖完：先「喝一口」說一句，再到這杯的結尾頁。原型 v46 的 rec2 ＋ end.html。 */
/**
 * 記錄這杯。live：沖完直接疊在沖煮畫面上（原型 v46），背景是起霧的鏡頭畫面，不另外放照片。
 */
export function BrewTasting({ brewId, edit = false, live = false, paper: paperProp }: { brewId: string; edit?: boolean; live?: boolean; paper?: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "loading" });
  const [text, setText] = useState(""), [words, setWords] = useState<string[]>([]);
  const [saving, setSaving] = useState(false), [notice, setNotice] = useState<string | null>(null);
  const [listening, setListening] = useState(false), [heard, setHeard] = useState("");
  const [shown, setShown] = useState(0), [allShown, setAllShown] = useState(false);
  const [share, setShare] = useState<"cards" | "qr" | null>(null);
  const lock = useRef(false), dictation = useRef<WebDictationAdapter | null>(null);
  // 沖完直接記（live）：原型 v46 rec2 一開始就是「喝一口」，下面一行切換怎麼記，最後可以放到「大家在沖」
  const home: Step = live ? "taste" : "pick";
  const auth = useAuth(), sharing = useCupSharing(brewId), [wantShare, setWantShare] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      const read = service().getFlavorFeedback(brewId);
      if (!read.ok) { setState({ status: "missing", message: read.message }); return; }
      if (read.brew.executionStatus !== "completed") { router.replace(`/brew/${encodeURIComponent(brewId)}`); return; }
      setText(read.value?.freeformNotes ?? "");
      setWords(quickTasteWordsFrom(read.value));
      setState({ status: "ready", brew: read.brew, step: !edit && (read.brew.feedbackStatus === "completed" || read.brew.feedbackStatus === "skipped") ? "end" : live ? "taste" : "pick" });
    }, 0);
    return () => clearTimeout(timer);
  }, [brewId, edit, live, router]);

  const step = state.status === "ready" ? state.step : null;
  useEffect(() => {
    if (!step) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers = reduce ? [setTimeout(() => setShown(2), 0)] : [setTimeout(() => setShown(1), 400), setTimeout(() => setShown(2), step === "end" ? 900 : 1600)];
    return () => { timers.forEach(clearTimeout); setShown(0); };
  }, [step]);
  useEffect(() => () => dictation.current?.dispose(), []);

  const cupPhoto = useBrewPhoto(brewId);
  if (state.status === "loading") return live ? null : <main className="cm-taste-page"><p className="cm-taste-status" role="status">正在讀取這一杯…</p></main>;
  if (state.status === "missing") return <main className="cm-taste-page"><div className="cm-taste-status"><h1>找不到這一杯</h1><p>{state.message}</p><Link href="/journal">回日誌</Link></div></main>;

  /* 沒開鏡頭（沒有這杯的照片）：白紙，畫杯子和分享壺（原型 html.nophoto / .rec2.lite）。 */
  const paper = paperProp ?? !cupPhoto;
  const { brew } = state, plan = brew.brewPlan, snapshot = brew.recipeSnapshot;
  const bean = brew.recordDetails?.bean?.name ?? snapshot.bean?.name ?? plan.beanMetadata?.name ?? null;
  const used = brew.actualTotalTimeSeconds, free = isFreeBrew(brew), numbers = brewNumbers(brew);
  const meta = [bean ? `${bean} × ${snapshot.title}` : snapshot.title, used == null ? "—" : fmtTime(used), free ? (numbers.dose !== null && numbers.water !== null ? `${fmtGrams(numbers.dose)} g / ${fmtGrams(numbers.water)} g` : null) : `${fmtGrams(plan.coffeeDose.value)} g / ${fmtGrams(plan.waterTotal.value)} g`].filter(Boolean).join(" · ");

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
    if (live && !skip && wantShare && !sharing.shared) void sharing.toggle();
  };

  const go = (step: Step) => setState({ status: "ready", brew, step });
  const saveMode = (run: () => ReturnType<BrewService["saveCupping"]>) => {
    if (lock.current) return;
    lock.current = true; setSaving(true); setNotice(null);
    const result = run();
    lock.current = false; setSaving(false);
    if (!result.ok) { setNotice("沒有存成功，內容還在，請再按一次。"); return; }
    setState({ status: "ready", brew: result.value, step: "end" });
  };
  const saveGuide = (guided: GuidedTasting) => saveMode(() => service().saveGuidedTasting(brew.id, guided));
  const saveCooled = (cooled: CooledTastingValue) => { let ok = false; saveMode(() => { const result = service().saveCooled(brew.id, cooled); ok = result.ok; return result; }); return ok; };
  const shareData = () => shareCupData(brew, cupHeadline(saidText, savedWords), window.location.origin, cupPhoto);
  const saveSheet = (sheet: CuppingSheet) => saveMode(() => service().saveCupping(brew.id, sheet));

  const saidText = brew.flavorFeedback?.freeformNotes, savedGuide = brew.flavorFeedback?.guided, savedWords = savedGuide ? guidedWords(savedGuide) : quickTasteWordsFrom(brew.flavorFeedback);
  const cupping = brew.flavorFeedback?.cupping;
  const next = nextTryFromFeedback(brew.flavorFeedback);
  const when = new Date(brew.completedAt ?? brew.updatedAt).toLocaleString("zh-TW", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
  const again = brewAgainHref(brew);

  const Shell = live ? "div" : "main";
  return <Shell className={live ? "cm-taste-live" : "cm-taste-page"}>
    <section className={`cm-taste${live ? " is-live" : ""}${paper ? " is-paper" : ""} cm-taste-${state.step}${state.step === "end" && allShown ? " is-all" : ""}`} data-shown={shown} aria-labelledby="cm-taste-h" onClick={state.step === "end" ? event => { if (!(event.target as Element).closest("a, button, input, textarea")) setAllShown(true); } : undefined}>
      {!live && !paper && <div className="cm-taste-bg" aria-hidden="true">{cupPhoto
        // eslint-disable-next-line @next/next/no-img-element -- 這杯鏡頭取的照片（本機 blob）；沖完就在它上面起霧、寫字。
        ? <img src={cupPhoto} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
        : <Image src="/images/prepare-cover.jpg" alt="" fill priority unoptimized sizes="440px" />}</div>}
      <div className="cm-taste-shade" aria-hidden="true" />
      {paper && state.step === "end" && <div className="cm-taste-still" aria-hidden="true"><CupAndServer ids="te" /></div>}
      {state.step === "pick" ? <>
        <div className="cm-taste-top cm-taste-a1"><span /><button type="button" onClick={() => finishTasting(true)} disabled={saving}>先跳過</button></div>
        <div className="cm-taste-a1 cm-tm-wrap"><TastingPick onPick={mode => go(mode === "line" ? "taste" : mode)} /></div>
      </> : state.step === "guide" ? <div className="cm-tm-wrap is-shown"><TastingGuide initial={brew.flavorFeedback?.guided} saving={saving} paper={paper} onBack={() => go(home)} onDone={saveGuide} />{notice && <p className="cm-taste-notice cm-tm-err" role="alert">{notice}</p>}</div>
      : state.step === "sheet" ? <div className="cm-tm-wrap is-shown"><TastingSheet initial={cupping} saving={saving} onBack={() => go(home)} onDone={saveSheet} />{notice && <p className="cm-taste-notice cm-tm-err" role="alert">{notice}</p>}</div>
      : state.step === "taste" ? <>
        {live ? <div className="cm-taste-top cm-taste-a1"><span /><button type="button" className="cm-taste-pl40" onClick={() => finishTasting(true)} disabled={saving}>先不記</button></div>
          : <div className="cm-taste-top cm-taste-a1"><button type="button" className="cm-taste-icon cm-taste-round" aria-label="回開頭" onClick={() => go("pick")}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5" /></svg></button><span /><button type="button" className="cm-taste-pl40" onClick={() => finishTasting(true)} disabled={saving}>先不記</button></div>}
        <div className="cm-taste-body">
          <div className="cm-taste-sp">{paper && <PourOnce />}</div>
          <div className="cm-taste-a1">
            <h1 id="cm-taste-h" className="cm-taste-big">喝一口。</h1>
            {live && <div className="cm-taste-modes" role="group" aria-label="怎麼記">
              <button type="button" aria-pressed="true">說一句<Underline /></button>
              <button type="button" aria-pressed="false" onClick={() => go("guide")}>慢慢品<Underline /></button>
              <button type="button" aria-pressed="false" onClick={() => go("sheet")}>分次記<Underline /></button>
            </div>}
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
            <div className="cm-taste-words" role="group" aria-label="這杯的感覺">
              {QUICK_TASTE_WORDS.map(({ word }) => <button type="button" key={word} aria-pressed={words.includes(word)} onClick={() => toggleWord(word)}>{word}<Underline /></button>)}
            </div>
            {live && !free && auth.status === "authenticated" && <div className="cm-taste-shr">
              <div><b>也放到「大家在沖」</b></div>
              <button type="button" className="cm-taste-sw" role="switch" aria-checked={wantShare || sharing.shared} aria-label="放到「大家在沖」" disabled={sharing.shared} onClick={() => setWantShare(!wantShare)} />
            </div>}
            {notice && <p className="cm-taste-notice" role="alert">{notice}</p>}
          </div>
        </div>
        <button type="button" className="cm-taste-save cm-taste-a2" onClick={() => finishTasting(false)} disabled={saving}>{saving ? "存起來…" : "存起來"}</button>
      </> : <>
        <div className="cm-taste-top cm-taste-a1">
          <Link href="/journal" aria-label="回日誌" className="cm-taste-icon cm-taste-round"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5" /></svg></Link>
          <span />
          <Link href="/" aria-label="回首頁" className="cm-taste-icon cm-taste-round"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 9.2 10 3.8l6.5 5.4V16a.8.8 0 0 1-.8.8h-3.4v-4.6H7.7v4.6H4.3a.8.8 0 0 1-.8-.8Z" /></svg></Link>
        </div>
        <div className="cm-taste-body">
          <div className="cm-taste-sp" />
          <div>
            {(brew.beanId || bean) && <span className="cm-taste-bagi cm-rv" style={{ ["--d" as string]: ".1s" }}><BeanBag beanId={brew.beanId} name={bean ?? ""} /></span>}
            <p className="cm-taste-meta cm-rv" style={{ ["--d" as string]: ".3s" }}>{when}{bean ? ` · ${bean}` : ""}</p>
            {savedGuide && guidedDiary(savedGuide)
              ? <h1 id="cm-taste-h" className="cm-taste-head cm-taste-diary cm-rv" style={{ ["--d" as string]: "1.2s" }}>{guidedDiary(savedGuide)}</h1>
              : <h1 id="cm-taste-h" className="cm-taste-head cm-rv" style={{ ["--d" as string]: "1.2s" }}>{cupHeadline(saidText, savedWords)}</h1>}
            {savedGuide?.like.note && <p className="cm-taste-quote cm-rv" style={{ ["--d" as string]: "1.8s" }}>{savedGuide.like.note}</p>}
            {!savedGuide && saidText && cupHeadline(saidText, []) !== saidText && <p className="cm-taste-quote cm-rv" style={{ ["--d" as string]: "1.8s" }}>「{saidText}」</p>}
            {!savedGuide && !!savedWords.length && <p className="cm-taste-tags cm-rv" style={{ ["--d" as string]: "2.2s" }}>{savedWords.join(" · ")}</p>}
            {cupping && cupping.rounds.length > 0 && <p className="cm-taste-tags cm-rv" style={{ ["--d" as string]: "2.2s" }}>分次記了 {cupping.rounds.length} 輪{cupping.rounds.some(round => round.liking !== undefined) ? ` · 喜歡程度 ${cupping.rounds.filter(round => round.liking !== undefined).map(round => round.liking).join(" → ")}` : ""}</p>}
            {cupping && cupping.rounds.length > 1 && <CuppingChange rounds={Object.fromEntries(cupping.rounds.map(round => [round.phase, round]))} phases={cupping.rounds.map(round => round.phase)} />}
          </div>
          <div>
            <svg className="cm-pdl" viewBox="0 0 300 10" preserveAspectRatio="none" aria-hidden="true"><path style={{ ["--d" as string]: "3s" }} d="M2 6 C 60 3, 120 8, 180 5 S 270 4, 298 6" /></svg>
            <Link href={again} className="cm-taste-nextlk cm-rv" style={{ ["--d" as string]: "3.4s" }}><p className="cm-taste-k">下一杯</p>
            <h2 className="cm-taste-next">{next.title}</h2>
            <p className="cm-taste-sub">{next.detail}</p>
</Link>
            <div className="cm-rv" style={{ ["--d" as string]: "4.6s" }}>
            {!(cupping && cupping.rounds.length) && !savedGuide && <CoolLater cooled={brew.flavorFeedback?.cooled} hot={brew.feedbackStatus === "completed" ? cupHeadline(saidText, savedWords) : ""} bean={bean} saving={saving} onSave={saveCooled} />}
            {brew.feedbackStatus === "skipped" && <button type="button" className="cm-taste-link" onClick={() => go("pick")}>補記這杯的味道</button>}
            </div>
            <svg className="cm-pdl" viewBox="0 0 300 10" preserveAspectRatio="none" aria-hidden="true"><path style={{ ["--d" as string]: "5.6s" }} d="M2 6 C 60 3, 120 8, 180 5 S 270 4, 298 6" /></svg>
          </div>
          {/* 自己沖的：粉和水都有填才做得出卡片；沒有配方可以掃 */}
          {(!free || (numbers.dose !== null && numbers.water !== null)) && <div className="cm-shr cm-rv" style={{ ["--d" as string]: "5.9s" }}>
          <button type="button" onClick={() => setShare("cards")}><svg viewBox="0 0 40 40" aria-hidden="true"><path style={{ ["--l" as string]: 190 }} d="M9 11.5 C 16 10.8, 24 10.6, 31.6 10.9 C 31.9 18, 31.7 25, 31.5 32.2 C 24 32.6, 16 32.5, 8.8 32.3 C 8.4 25, 8.6 18, 9 11.5 M12.5 7.4 C 18 7.1, 24 7.2, 28.4 7.5 M13 26.5 C 17 22, 20 20.5, 22.5 23.5 C 24.5 21.5, 26.5 21.8, 28.6 25" /></svg>做成卡片</button>
          {!free && <button type="button" onClick={() => setShare("qr")}><svg viewBox="0 0 40 40" aria-hidden="true"><path style={{ ["--l" as string]: 260 }} d="M7 7.3 C 10.5 7, 13.5 7.2, 16 7.1 C 16.2 10.2, 16 13.4, 16.1 16 C 13 16.2, 10 16, 7.2 16.1 C 7 13, 7.2 10, 7 7.3 M24 7.2 C 27 7, 30 7.3, 33 7.1 C 33.2 10.4, 32.9 13.2, 33.1 16 C 30 16.1, 27 15.9, 24.1 16.2 C 23.9 13, 24.2 10.2, 24 7.2 M7.1 24 C 10.2 24.2, 13 23.9, 16 24.1 C 16.2 27, 15.9 30.2, 16.1 33 C 13 33.1, 10 32.9, 7.2 33.1 C 7 30, 7.3 27, 7.1 24 M24 24.5 L 26 24.4 M30 24.2 L 33 24.4 M24.2 29 L 28.5 28.9 M31.5 29.2 L 33 29 M24 33 L 26.5 33.1 M29.5 33 L 33 32.9" /></svg>掃碼拿配方</button>}
          <button type="button" onClick={async () => { const note = await shareCupLink(shareData()); if (note) setNotice(note); }}><svg viewBox="0 0 40 40" aria-hidden="true"><path style={{ ["--l" as string]: 140 }} d="M20 25 C 19.6 18, 20.3 11, 20 6 M13.5 12 C 16 9.6, 18 7.6, 20 5.6 C 22.2 7.8, 24.2 9.8, 26.5 12.2 M12 18.5 C 9.5 18.6, 8.6 19.4, 8.7 22 C 8.6 26.4, 8.8 30.2, 9 33.4 C 16 33.8, 24 33.6, 31.2 33.3 C 31.4 28.6, 31.3 23.8, 31 19.2 C 30.6 18.6, 29.6 18.4, 28 18.5" /></svg>傳給朋友</button>
        </div>}
        {notice && <p className="cm-taste-notice cm-shr-note" role="status">{notice}</p>}
        </div>
        <Link data-no-vt href={`/journal?new=${encodeURIComponent(brew.id)}`} onClick={() => rememberFlyFrom(brew.id)} className="cm-taste-save cm-rv" style={{ ["--d" as string]: "7s" }}>收進日誌</Link>
        {share === "cards" && <ShareCards data={shareData()} onClose={() => setShare(null)} />}
        {share === "qr" && <QrSlip url={shareData().url} onClose={() => setShare(null)} />}
      </>}
    </section>
  </Shell>;
}
