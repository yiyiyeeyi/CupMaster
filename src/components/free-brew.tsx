"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDuration, type Brew } from "@/domain";
import { calculateActiveSeconds } from "@/domain/brew-timer";
import { beanDisplayName } from "@/domain/beans";
import { FREE_BREW_TITLE } from "@/domain/free-brew";
import { blankPours, emptyFreeBrewNotes, freeBrewNotesFrom, lastCup, type FreeBrewNotes, type LastCup } from "@/domain/free-brew-notes";
import { parseSpokenBrew } from "@/domain/spoken-brew";
import { BrewService } from "@/application/brew-service";
import { finishFreeBrew, saveFreeBrewNotes, startFreeBrew } from "@/application/free-brew";
import { CameraCaptureService, type CameraCaptureSnapshot } from "@/infrastructure/camera";
import { WebDictationAdapter } from "@/infrastructure/voice/web-guidance-voice";
import { LocalBeanRepository } from "@/repositories/local-bean-repository";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { BrewBackButton } from "./brew-back-button";
import { BrewPhotoGrabber } from "./brew-photo-grabber";
import { BrewTasting } from "./brew-tasting";
import { BREW_RECORDING_EVENT, BrewVideoRecorder, type BrewRecordingState } from "./brew-video-recorder";
import { NotesPicker, NotesRows, NotesSentence, NotesSheet, type NotesBean, type NotesPanel } from "./free-brew-notes";
import { LiveBrewWakeLock } from "./live-brew-wake-lock";
import { LivePauseSheet } from "./live-brew-hud";
import "./live-brew-hud.css";
import "./free-brew.css";

const service = () => new BrewService(new LocalBrewRepository());
const SAVE_FAILED = "沒有存成功，請再按一次。";

/** 自己沖：沒有配方、不用對準濾杯。鏡頭滿版，可以直接按開始，也可以先點一句話裡的詞、用說的、或寫細一點；沖完同一張表再改。
 *  `resume`：重新整理後接著沖的那一杯（那一頁已經放了錄影和取照片的元件）。 */
/** `from`：從「沖煮」頁哪一杯進來的，淡色的字先用那一杯。 */
export function FreeBrew({ resume, from }: { resume?: Brew; from?: string }) {
  const router = useRouter();
  const [brew, setBrew] = useState<Brew | null>(resume ?? null), [step, setStep] = useState<"brew" | "amounts" | "taste">("brew");
  const [now, setNow] = useState(() => Date.now()), [notice, setNotice] = useState<string | null>(null);
  const [recording, setRecording] = useState<BrewRecordingState>("off");
  const [camera] = useState(() => new CameraCaptureService());
  const [cameraState, setCameraState] = useState<CameraCaptureSnapshot>(() => camera.getSnapshot());
  const video = useRef<HTMLVideoElement>(null), lock = useRef(false);
  const [notes, setNotes] = useState<FreeBrewNotes>(() => resume ? freeBrewNotesFrom(resume) : emptyFreeBrewNotes());
  const [last, setLast] = useState<LastCup>(() => lastCup([])), [beans, setBeans] = useState<NotesBean[]>([]);
  const [panel, setPanel] = useState<NotesPanel | null>(null), [sheet, setSheet] = useState(false), [detailed, setDetailed] = useState(() => !!resume?.recordDetails?.pouring?.pours?.length || !!resume?.recordDetails?.notes);
  const [listening, setListening] = useState(false), dictation = useRef<WebDictationAdapter | null>(null);
  const started = brew !== null, paused = brew?.executionStatus === "paused", done = brew?.executionStatus === "completed";

  const openCamera = useCallback(async () => {
    const result = await camera.start({ preferredFacingMode: "environment", idealWidth: 1280, idealHeight: 720, idealFrameRate: 30 });
    if (result.state !== "ready" || !video.current) return;
    try { await camera.attachToVideo(video.current); } catch { camera.stop(); }
  }, [camera]);

  useEffect(() => {
    const unsubscribe = camera.subscribe(setCameraState);
    const timer = window.setTimeout(() => void openCamera(), 0);
    return () => { window.clearTimeout(timer); unsubscribe(); camera.stop(); };
  }, [camera, openCamera]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const brews = new LocalBrewRepository().listAll(), read = new LocalBeanRepository().read();
      setLast(lastCup(brews.value, from));
      if (read.ok) setBeans(read.value.beans.filter(bean => !bean.deletedAt).map(bean => ({ id: bean.id, name: beanDisplayName(bean) })));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [from]);
  useEffect(() => () => dictation.current?.dispose(), []);
  // 切到別的 App 再回來，手機可能已經把鏡頭收走：回來時重新打開
  useEffect(() => {
    if (done) return;
    const back = () => {
      if (document.visibilityState !== "visible") return;
      setNow(Date.now());
      const tracks = camera.getStream()?.getVideoTracks() ?? [];
      if (tracks.length > 0 && tracks.every(track => track.readyState === "ended")) void openCamera();
      else if (video.current?.paused && tracks.length > 0) void video.current.play().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [camera, done, openCamera]);
  useEffect(() => {
    if (!started || done) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [started, done]);
  useEffect(() => {
    const heard = (event: Event) => { if (event instanceof CustomEvent) setRecording(event.detail as BrewRecordingState); };
    window.addEventListener(BREW_RECORDING_EVENT, heard);
    return () => window.removeEventListener(BREW_RECORDING_EVENT, heard);
  }, []);

  function run(action: () => ReturnType<BrewService["startBrewSession"]>): Brew | null {
    if (lock.current) return null;
    lock.current = true;
    const result = action();
    lock.current = false;
    setNow(Date.now());
    if (!result.ok) { setNotice(SAVE_FAILED); return null; }
    setNotice(null); setBrew(result.value);
    return result.value;
  }
  function start() {
    // 聽寫只在開始前用：有些手機聽寫時會把錄影的聲音關掉
    dictation.current?.dispose(); dictation.current = null; setListening(false); setPanel(null); setSheet(false);
    const next = run(() => startFreeBrew(new LocalBrewRepository(), {}, notes));
    // 重新整理時接得回同一杯
    if (next) window.history.replaceState(null, "", `/brew/${encodeURIComponent(next.id)}`);
  }
  function finish() { if (brew && run(() => finishFreeBrew(new LocalBrewRepository(), brew.id))) setStep("amounts"); }
  function discard() {
    if (!brew) return;
    const result = service().restartBrewSession(brew.id, brew.executionRun ?? 1);
    if (!result.ok) { setNotice(SAVE_FAILED); return; }
    camera.stop(); router.replace("/brew");
  }
  function toggleMic() {
    if (listening) { dictation.current?.stop(); return; }
    dictation.current ??= new WebDictationAdapter(said => {
      const heard = parseSpokenBrew(said, beans);
      if (Object.keys(heard).length) { setNotes(current => ({ ...current, ...heard })); setNotice(null); }
      else setNotice(`聽到「${said.slice(0, 24)}」，沒有聽到豆子或數字。再說一次，或直接點字。`);
    }, () => {
      setListening(false);
      // 聽寫結束後鏡頭可能被手機收走，重新打開
      const tracks = camera.getStream()?.getVideoTracks() ?? [];
      if (tracks.length > 0 && tracks.every(track => track.readyState === "ended")) void openCamera();
    });
    if (!dictation.current.supported) { setNotice("這個瀏覽器不能用說的，直接點字就好。"); return; }
    const on = dictation.current.start();
    setListening(on); setNotice(on ? null : "麥克風沒有打開，直接點字就好。");
  }
  function save() {
    if (!brew || lock.current) return;
    lock.current = true;
    const result = saveFreeBrewNotes(new LocalBrewRepository(), brew.id, notes);
    lock.current = false;
    if (!result.ok) { setNotice(result.code === "invalid_record_details" ? "有一格要再看一下。" : SAVE_FAILED); return; }
    setNotice(null); taste();
  }
  function taste() {
    if (!brew) return;
    setStep("taste");
    window.history.replaceState(null, "", `/brew/${encodeURIComponent(brew.id)}/complete`);
  }

  const live = cameraState.state === "ready", waiting = cameraState.state === "idle" || cameraState.state === "requesting";
  const clockAt = brew?.pausedAt ? Date.parse(brew.pausedAt) : now;
  const elapsed = done ? brew.actualTotalTimeSeconds ?? 0 : brew ? calculateActiveSeconds(brew.startedAt, brew.accumulatedPauseSeconds, clockAt) : 0;
  const paper = !live && !waiting;

  return <main className="cm-live-page">
    <section className="cm-live cm-free" aria-label={FREE_BREW_TITLE} data-haze={done ? "" : undefined} data-paper={paper ? "" : undefined}>
      <div className="cm-live-bg"><div className="guided-camera-preview" data-off={live ? undefined : ""}><video ref={video} aria-label="鏡頭預覽" muted playsInline /></div></div>
      <div className="cm-live-shade" aria-hidden="true" />
      <div className="cm-live-grain" aria-hidden="true" />
      <header className="cm-live-top">
        {brew ? <BrewBackButton brewId={brew.id} backTo="/brew" onLeaving={() => camera.stop()} /> : panel ? <button type="button" className="back-link" aria-label="不改了" onClick={() => setPanel(null)}>←</button> : sheet ? <button type="button" className="back-link" aria-label="收起來" onClick={() => setSheet(false)}>←</button> : <Link href="/brew" className="back-link" aria-label="回沖煮">←</Link>}
        {started && <span className="cm-live-ti">{FREE_BREW_TITLE}</span>}
        {started && live && recording !== "off" && <span className="cm-live-chip cm-free-rec" role="status"><i />{recording === "paused" ? "錄影暫停" : "錄影中"}</span>}
      </header>
      {paper && !done && <div className="cm-live-msg" role="status">鏡頭沒有打開，這杯不會錄影<br /><button type="button" className="cm-live-link" onClick={() => void openCamera()}>再開一次鏡頭</button></div>}
      <div className="cm-live-low">
        {started ? <>
          <p className="cm-live-n">{formatDuration(elapsed)}</p>
          {notes.method && <p className="cm-fn-now">{notes.method}</p>}
        </> : <>
          <NotesSentence notes={notes} last={last} onOpen={setPanel} />
          <button type="button" className="cm-fn-more" onClick={() => { setDetailed(true); if (!notes.pours.length) setNotes({ ...notes, pours: blankPours(notes.method) }); setSheet(true); }}>寫細一點</button>
          {listening && <p className="cm-live-note" role="status">在聽…</p>}
        </>}
        {notice && <p className="cm-live-note" role="alert">{notice}</p>}
        <div className="cm-live-ctl">
          {!started ? <><button type="button" className="cm-live-pill ic cm-fn-mic" data-on={listening ? "" : undefined} aria-pressed={listening} aria-label={listening ? "說完了" : "用說的"} onClick={toggleMic}><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="7.5" y="2.5" width="5" height="9" rx="2.5" /><path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5" /></svg></button><button type="button" className="cm-live-pill main" disabled={waiting} onClick={start}>{waiting ? "正在打開鏡頭…" : "開始"}</button></> : <>
            <button type="button" className="cm-live-pill ic" aria-label="暫停" onClick={() => { if (brew) run(() => service().pauseBrewSession(brew.id)); }}><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M6.5 4v10M11.5 4v10" /></svg></button>
            <button type="button" className="cm-live-pill main" onClick={finish}>沖完了</button>
          </>}
        </div>
      </div>
      {paused && brew && <LivePauseSheet onResume={() => { run(() => service().resumeBrewSession(brew.id)); }} onFinish={finish} onDiscard={discard} />}
      {!started && sheet && <NotesSheet title="這杯怎麼沖" onClose={() => setSheet(false)}>{close => <>
        <NotesRows notes={notes} onChange={setNotes} onOpen={setPanel} detailed={detailed} onDetail={() => setDetailed(true)} />
        <button type="button" className="cm-fn-go" onClick={close}>好</button>
      </>}</NotesSheet>}
      {done && step === "amounts" && <div className="cm-free-am">
        <div className="cm-free-am-t"><small>沖了</small><b>{formatDuration(elapsed)}</b></div>
        <section className="cm-free-sheet" aria-labelledby="cm-free-h">
          <h2 id="cm-free-h">這杯用了多少？</h2>
          <NotesRows notes={notes} onChange={setNotes} onOpen={setPanel} detailed={detailed} onDetail={() => setDetailed(true)} />
          {notice && <p className="cm-free-err" role="alert">{notice}</p>}
          <button type="button" className="cm-fn-go" onClick={save}>下一步：喝一口</button>
          <button type="button" className="cm-fn-txt is-mid" onClick={save}>之後再補</button>
        </section>
      </div>}
      {panel && (!started || (done && step === "amounts")) && <NotesPicker key={JSON.stringify(panel)} panel={panel} notes={notes} onChange={setNotes} last={last} beans={beans} detailed={detailed} paper={sheet || done} onClose={() => setPanel(null)} />}
      {done && step === "taste" && <BrewTasting brewId={brew.id} live paper={paper} />}
    </section>
    <div className="cm-live-wake"><LiveBrewWakeLock preparing={!started} active={!done} /></div>
    {brew && !resume && <><BrewPhotoGrabber brewId={brew.id} /><BrewVideoRecorder brewId={brew.id} /></>}
  </main>;
}
