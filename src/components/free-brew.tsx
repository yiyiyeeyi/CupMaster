"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDuration, type Brew } from "@/domain";
import { calculateActiveSeconds } from "@/domain/brew-timer";
import { FREE_BREW_TITLE } from "@/domain/free-brew";
import { BrewService } from "@/application/brew-service";
import { finishFreeBrew, startFreeBrew } from "@/application/free-brew";
import { CameraCaptureService, type CameraCaptureSnapshot } from "@/infrastructure/camera";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { BrewBackButton } from "./brew-back-button";
import { BrewPhotoGrabber } from "./brew-photo-grabber";
import { BrewTasting } from "./brew-tasting";
import { BREW_RECORDING_EVENT, BrewVideoRecorder, type BrewRecordingState } from "./brew-video-recorder";
import { FreeBrewAmounts } from "./free-brew-amounts";
import { LiveBrewWakeLock } from "./live-brew-wake-lock";
import { LivePauseSheet } from "./live-brew-hud";
import "./live-brew-hud.css";
import "./free-brew.css";

const service = () => new BrewService(new LocalBrewRepository());
const SAVE_FAILED = "沒有存成功，請再按一次。";

/** 先沖，之後再補：沒有配方、不用對準濾杯。鏡頭滿版，按開始就計時和錄影，沖完再補數字。
 *  `resume`：重新整理後接著沖的那一杯（那一頁已經放了錄影和取照片的元件）。 */
export function FreeBrew({ resume }: { resume?: Brew }) {
  const router = useRouter();
  const [brew, setBrew] = useState<Brew | null>(resume ?? null), [step, setStep] = useState<"brew" | "amounts" | "taste">("brew");
  const [now, setNow] = useState(() => Date.now()), [notice, setNotice] = useState<string | null>(null);
  const [recording, setRecording] = useState<BrewRecordingState>("off");
  const [camera] = useState(() => new CameraCaptureService());
  const [cameraState, setCameraState] = useState<CameraCaptureSnapshot>(() => camera.getSnapshot());
  const video = useRef<HTMLVideoElement>(null), lock = useRef(false);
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
    const next = run(() => startFreeBrew(new LocalBrewRepository()));
    // 重新整理時接得回同一杯
    if (next) window.history.replaceState(null, "", `/brew/${encodeURIComponent(next.id)}`);
  }
  function finish() { if (brew && run(() => finishFreeBrew(new LocalBrewRepository(), brew.id))) setStep("amounts"); }
  function discard() {
    if (!brew) return;
    const result = service().restartBrewSession(brew.id, brew.executionRun ?? 1);
    if (!result.ok) { setNotice(SAVE_FAILED); return; }
    camera.stop(); router.replace("/brew/prepare");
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
        {brew ? <BrewBackButton brewId={brew.id} backTo="/brew/prepare" onLeaving={() => camera.stop()} /> : <Link href="/brew/prepare" className="back-link" aria-label="返回準備">←</Link>}
        <span className="cm-live-ti">{FREE_BREW_TITLE}</span>
        {started && live && recording !== "off" && <span className="cm-live-chip cm-free-rec" role="status"><i />{recording === "paused" ? "錄影暫停" : "錄影中"}</span>}
      </header>
      {live && !started && <svg className="cm-free-ring" viewBox="-50 -50 100 100" aria-hidden="true"><circle r="48" /></svg>}
      {paper && !done && <div className="cm-live-msg" role="status">鏡頭沒有打開，這杯不會錄影<br /><button type="button" className="cm-live-link" onClick={() => void openCamera()}>再開一次鏡頭</button></div>}
      <div className="cm-live-low">
        <p className="cm-live-n">{formatDuration(elapsed)}</p>
        {notice && <p className="cm-live-note" role="alert">{notice}</p>}
        <div className="cm-live-ctl">
          {!started ? <button type="button" className="cm-live-pill main" disabled={waiting} onClick={start}>{waiting ? "正在打開鏡頭…" : "開始"}</button> : <>
            <button type="button" className="cm-live-pill ic" aria-label="暫停" onClick={() => { if (brew) run(() => service().pauseBrewSession(brew.id)); }}><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M6.5 4v10M11.5 4v10" /></svg></button>
            <button type="button" className="cm-live-pill main" onClick={finish}>沖完了</button>
          </>}
        </div>
      </div>
      {paused && brew && <LivePauseSheet onResume={() => { run(() => service().resumeBrewSession(brew.id)); }} onFinish={finish} onDiscard={discard} />}
      {done && step === "amounts" && <FreeBrewAmounts brewId={brew.id} seconds={elapsed} onDone={taste} />}
      {done && step === "taste" && <BrewTasting brewId={brew.id} live paper={paper} />}
    </section>
    <div className="cm-live-wake"><LiveBrewWakeLock preparing={!started} active={!done} /></div>
    {brew && !resume && <><BrewPhotoGrabber brewId={brew.id} /><BrewVideoRecorder brewId={brew.id} /></>}
  </main>;
}
