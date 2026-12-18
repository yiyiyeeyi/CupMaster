"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import type { Brew, RecipeStep } from "@/domain";
import { createPourPathPlaybackProps, formatDuration, pourIndexOf } from "@/domain";
import { effectivePourMethod } from "@/domain/pour-method";
import { BrewRuntimeController } from "@/application/brew-runtime/brew-runtime-controller";
import { GuidedBrewPersistenceService, type GuidedBrewClockAnchor } from "@/application/brew-runtime/guided-brew-persistence";
import { inspectGuidedBrewForeground } from "@/application/brew-runtime/guided-brew-foreground";
import { GuidedBrewResourceScope, GuidedBrewV1Session, type GuidedBrewStartSource } from "@/application/brew-runtime/guided-brew-v1-session";
import { BrewService } from "@/application/brew-service";
import { BrewInterruptionService } from "@/application/brew-interruption-service";
import { createBrewRuntimeRecipeDefinition, type NormalizedRect } from "@/domain/brew-runtime";
import { CameraCaptureService, FrameAnalysisService, FrameSampler, type CameraCaptureSnapshot } from "@/infrastructure/camera";
import { previewRectToFrameRoi } from "@/infrastructure/camera/camera-preview-geometry";
import { isWebVoiceStartSupported, WebGuidanceVoiceAdapter, WebVoiceStartAdapter } from "@/infrastructure/voice";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { LocalLiveBrewRepository } from "@/repositories/local-live-brew-repository";
import { BrewBackButton } from "./brew-back-button";
import { LiveBrewWakeLock } from "./live-brew-wake-lock";
import { LiveBrewHud, LivePauseSheet } from "./live-brew-hud";
import { PourPathGuide } from "./pour-path-guide";
import { BrewTasting } from "./brew-tasting";
import { BrewDrawing, brewDrawingState } from "./brew-drawing";
import { brewSheetCopy as sheetCopy } from "./brew-sheet-copy";
import { guidedBrewCopy as copy } from "./guided-brew-copy";
import "./guided-brew-camera.css";

// 原型 live.js place()：鏡頭畫面滿版寬、從上方開始（框 1:1.1），濾杯口圈在框的正中偏上，約 62% 寬（FOV 規則：手機在濾杯上方約 28 cm）。
const DRIPPER_REGION: Readonly<NormalizedRect> = { x: 0.1125, y: 0.15, width: 0.775, height: 0.645 };
/** 濾杯是圓的：框在畫面上永遠是正圓（高度依預覽長寬比由寬度推出），中心保持不動。 */
function circleRegion(next: NormalizedRect, aspect: number): NormalizedRect {
  const width = Math.min(Math.min(1, 1 / aspect), Math.max(0.2, next.width));
  const height = width * aspect;
  const centerX = next.x + next.width / 2, centerY = next.y + next.height / 2;
  return { x: Math.min(1 - width, Math.max(0, centerX - width / 2)), y: Math.min(1 - height, Math.max(0, centerY - height / 2)), width, height };
}
/** 鏡頭滿版時，對準圈放在頂列和下面文字之間的空位正中間；圈下面留三行提示字的位置（說明、小字、「找不到？」）。 */
function defaultDripperRegion(preview: HTMLElement): NormalizedRect | null {
  const box = preview.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  const page = preview.closest(".cm-live");
  const topBar = page?.querySelector(".cm-live-top")?.getBoundingClientRect();
  const low = page?.querySelector(".cm-live-low")?.getBoundingClientRect();
  const top = (topBar && topBar.height ? topBar.bottom - box.top : box.height * .1) + 12;
  const bottom = (low && low.height ? low.top - box.top : box.height * .6) - 104;
  const room = bottom - top;
  const size = Math.max(box.width * .5, Math.min(box.width * .84, room));
  const centerY = top + Math.max(size, room) / 2;
  return { x: (box.width - size) / 2 / box.width, y: (centerY - size / 2) / box.height, width: size / box.width, height: size / box.height };
}
/** 圈的下緣（畫面座標），提示字寫在它下面 */
function publishRegionBottom(preview: HTMLElement | null, region: NormalizedRect) {
  if (!preview) return;
  const box = preview.getBoundingClientRect();
  if (box.height) document.documentElement.style.setProperty("--cm-rim-bottom", `${Math.round(box.top + (region.y + region.height) * box.height)}px`);
}
type DripperRegionDrag = { mode: "move" | "resize"; pointerId: number; startX: number; startY: number; startRegion: NormalizedRect };

function executionNow() {
  // Wall time includes device sleep; camera coordinates keep their own contract.
  return Date.now();
}

/** 說給人聽的話只用中文和數字：配方步驟的英文標題、說明不唸，免得中文語音硬唸英文。 */
function spokenStart(step: RecipeStep, index: number): string {
  const method = effectivePourMethod(step);
  if (method === "drain") return "停手，等它滴完。";
  const grams = `${Math.round(step.targetWaterGrams)} 克`;
  if (index === 0) return `悶蒸，倒到 ${grams}。`;
  return method === undefined || method === "circle" ? `繞圈倒到 ${grams}。` : `${sheetCopy.pourMethods[method]}，倒到 ${grams}。`;
}

function withFallbackGuidance(steps: readonly RecipeStep[]): RecipeStep[] {
  return steps.map((step, index) => {
    if (step.guidance !== undefined) return step;
    const last = index === steps.length - 1;
    return {
      ...step,
      guidance: {
        start: spokenStart(step, index),
        end: last ? "倒完了，等它滴完。" : "好，準備下一段。",
      },
    };
  });
}

function cameraMessage(camera: CameraCaptureSnapshot) {
  switch (camera.state) {
    case "idle": return copy.cameraIdle;
    case "requesting": return copy.cameraRequesting;
    case "ready": return copy.cameraReady;
    case "permission_denied": return copy.cameraDenied;
    case "unsupported": return copy.cameraUnsupported;
    case "unavailable": return copy.cameraUnavailable;
    case "error": return copy.cameraError;
  }
}

export function GuidedBrewV1({ brew }: { brew: Brew }) {
  const router = useRouter();
  const [interruption] = useState(() => new BrewInterruptionService(new LocalBrewRepository(), new LocalLiveBrewRepository()));
  const awayRef = useRef(false);
  const redirectingRef = useRef(false);
  const overrunRef = useRef(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [overrun, setOverrun] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraPreviewRef = useRef<HTMLDivElement>(null);
  const dripperRegionRef = useRef<NormalizedRect>({ ...DRIPPER_REGION });
  /** 使用者自己拖過圈，就不再自動擺位置 */
  const regionMovedRef = useRef(false);
  const regionDragRef = useRef<DripperRegionDrag | null>(null);
  const [haze, setHaze] = useState(false);
  const [dripperRegion, setDripperRegion] = useState<NormalizedRect>(() => ({ ...DRIPPER_REGION }));
  const samplerRef = useRef<FrameSampler | null>(null);
  const samplerUnsubscribeRef = useRef<(() => void) | null>(null);
  const cameraRequestRef = useRef(0);
  const executionAnchorRef = useRef<GuidedBrewClockAnchor | null>(null);
  const executionSaveErrorRef = useRef<string | null>(null);
  const startLock = useRef(false);
  const voiceStartRef = useRef<WebVoiceStartAdapter | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [interruptionFailed, setInterruptionFailed] = useState(false);
  const [completionSaveFailed, setCompletionSaveFailed] = useState(false);
  const [speechEnabled, setSpeechEnabled] = useState(true);
  /** 找了一陣子還沒找到濾杯，才讓人自己按「放好了」 */
  const [rimHelp, setRimHelp] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceStartSupported] = useState(isWebVoiceStartSupported);
  const [camera] = useState(() => new CameraCaptureService());
  const [analyzer] = useState(() => new FrameAnalysisService({ roi: { ...DRIPPER_REGION } }));
  const [voice] = useState(() => new WebGuidanceVoiceAdapter({ language: "zh-TW", enabled: true }));
  const [executionPersistence] = useState(() => new GuidedBrewPersistenceService(new LocalBrewRepository()));
  const [session] = useState(() => {
    const recipe = createBrewRuntimeRecipeDefinition({
      recipeId: brew.recipeSnapshot.sourceRecipeId ?? brew.sourceRecipeId,
      recipeName: brew.recipeSnapshot.title,
      steps: withFallbackGuidance([...brew.recipeSnapshot.steps].sort((left, right) => left.order - right.order)),
    });
    const runtime = new BrewRuntimeController({ sessionId: `guided:${brew.id}`, recipe, mode: "manual", runNumber: brew.executionRun ?? 1 });
    return new GuidedBrewV1Session({
      runtime,
      voice,
    });
  });
  const [snapshot, setSnapshot] = useState(() => session.getSnapshot());
  const searching = snapshot.mode === "camera" && snapshot.phase !== "BREWING" && snapshot.phase !== "COMPLETED" && !snapshot.positioning.placementConfirmed;
  useEffect(() => {
    if (!searching) return;
    const timer = window.setTimeout(() => setRimHelp(true), 8000);
    return () => { window.clearTimeout(timer); setRimHelp(false); };
  }, [searching]);
  const readyToStart = snapshot.mode === "camera" && snapshot.phase === "READY";
  useEffect(() => { if (readyToStart) voice.say("對準了，可以開始了"); }, [readyToStart, voice]);
  const [cameraSnapshot, setCameraSnapshot] = useState(() => camera.getSnapshot());

  const updateAnalyzerRoi = useCallback((region: NormalizedRect = dripperRegionRef.current) => {
    const video = videoRef.current;
    const preview = cameraPreviewRef.current;
    if (!video || !preview) return;
    const roi = previewRectToFrameRoi(region, video.videoWidth, video.videoHeight, preview.clientWidth, preview.clientHeight);
    if (roi) analyzer.setRoi(roi);
  }, [analyzer]);

  function updateDripperRegion(next: NormalizedRect) {
    const bounds = cameraPreviewRef.current?.getBoundingClientRect();
    const region = circleRegion(next, bounds && bounds.width && bounds.height ? bounds.width / bounds.height : 1);
    regionMovedRef.current = true;
    dripperRegionRef.current = region;
    setDripperRegion(region);
    publishRegionBottom(cameraPreviewRef.current, region);
    updateAnalyzerRoi(region);
  }

  function beginRegionDrag(mode: DripperRegionDrag["mode"], event: ReactPointerEvent<HTMLDivElement>) {
    if (snapshot.phase === "BREWING" || snapshot.phase === "COMPLETED" || cameraSnapshot.state !== "ready") return;
    const preview = cameraPreviewRef.current;
    if (!preview) return;
    event.preventDefault();
    preview.setPointerCapture(event.pointerId);
    regionDragRef.current = {
      mode,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startRegion: { ...dripperRegionRef.current },
    };
  }

  function moveRegionDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = regionDragRef.current;
    const preview = cameraPreviewRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !preview) return;
    const bounds = preview.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const dx = (event.clientX - drag.startX) / bounds.width;
    const dy = (event.clientY - drag.startY) / bounds.height;
    const start = drag.startRegion;
    updateDripperRegion(drag.mode === "move"
      ? { ...start, x: start.x + dx, y: start.y + dy }
      : (() => { const grow = Math.max(dx, dy * bounds.height / bounds.width) * 2, width = start.width + grow; return { x: start.x - grow / 2, y: start.y, width, height: start.height }; })());
  }

  function endRegionDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (regionDragRef.current?.pointerId !== event.pointerId) return;
    regionDragRef.current = null;
    const preview = cameraPreviewRef.current;
    if (preview?.hasPointerCapture(event.pointerId)) preview.releasePointerCapture(event.pointerId);
  }

  function nudgeDripperRegion(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (cameraSnapshot.state !== "ready" || snapshot.phase === "BREWING" || snapshot.phase === "COMPLETED") return;
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const step = event.shiftKey ? 0.05 : 0.01;
    if (target.closest(".guided-region-resize")) {
      const grow = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -step : step;
      updateDripperRegion({ ...dripperRegionRef.current, width: dripperRegionRef.current.width + grow });
      return;
    }
    const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
    const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
    updateDripperRegion({ ...dripperRegionRef.current, x: dripperRegionRef.current.x + dx, y: dripperRegionRef.current.y + dy });
  }

  const startGuidedBrew = useCallback((source: GuidedBrewStartSource) => {
    const current = session.getSnapshot();
    if (startLock.current || current.phase !== "READY"
      || (current.mode === "camera" && camera.getSnapshot().state !== "ready")) return;
    startLock.current = true;
    const brews = new LocalBrewRepository();
    const result = new BrewService(brews).startBrewSession(brew.id);
    if (!result.ok) {
      setNotice(result.message);
      startLock.current = false;
      return;
    }
    if (result.resumed) {
      setNotice(copy.alreadyRunning);
      startLock.current = false;
      return;
    }
    const timestampMs = executionNow();
    executionAnchorRef.current = { wallTimeMs: Date.parse(result.value.startedAt ?? ""), runtimeTimeMs: timestampMs };
    const started = session.start(source, timestampMs);
    setVoiceListening(false);
    setNotice(executionSaveErrorRef.current ?? (started
      ? current.mode === "timer_voice" ? copy.startTimerVoice : copy.startCamera
      : copy.duplicateStart));
    startLock.current = false;
  }, [brew.id, camera, session]);
  const stopCamera = useCallback(() => {
    cameraRequestRef.current += 1;
    samplerUnsubscribeRef.current?.();
    samplerUnsubscribeRef.current = null;
    samplerRef.current?.stop();
    samplerRef.current = null;
    camera.stop();
    if (videoRef.current !== null) videoRef.current.srcObject = null;
    analyzer.reset();
  }, [analyzer, camera]);

  /**
   * 原型 v46 live.js toRecord()：沖完不換頁。鏡頭畫面原地起霧，「喝一口。」直接寫在上面。
   * 網址換成 /complete，重新整理或返回時會回到同一個記錄。
   */
  const beginRecord = useCallback(() => {
    samplerRef.current?.stop();
    setHaze(true);
    window.history.replaceState(null, "", `/brew/${encodeURIComponent(brew.id)}/complete`);
  }, [brew.id]);

  function chooseTimerVoice() {
    stopCamera();
    session.selectMode("timer_voice");
    setNotice(copy.timerVoiceDescription);
  }

  const startCamera = useCallback(async () => {
    if (videoRef.current === null) return;
    stopCamera();
    const request = cameraRequestRef.current;
    const result = await camera.start({ preferredFacingMode: "environment", idealWidth: 1280, idealHeight: 720, idealFrameRate: 30 });
    if (request !== cameraRequestRef.current || videoRef.current === null) return;
    if (result.state !== "ready") {
      session.selectMode("timer_voice");
      setNotice(cameraMessage(result));
      return;
    }
    try {
      await camera.attachToVideo(videoRef.current);
      if (request !== cameraRequestRef.current || videoRef.current === null) return;
      updateAnalyzerRoi();
      session.selectMode("camera");
      setNotice(null);
      const sampler = new FrameSampler(videoRef.current, { targetFps: 10 });
      samplerUnsubscribeRef.current = sampler.subscribe((sample) => {
        const analysis = analyzer.analyze(sample);
        const diagnostics = analyzer.getSnapshot();
        const positioningMotion = diagnostics.suspiciousGlobalMotion || diagnostics.suspectedLightingChange
          ? 1
          : analysis.roiMotionScore;
        // 畫面整個在晃或光線突變時，不相信這一張的杯口
        session.observePositioning(executionNow(), positioningMotion, diagnostics.suspiciousGlobalMotion || diagnostics.suspectedLightingChange ? 0 : analysis.dripperRimCoverage);
      });
      samplerRef.current = sampler;
      sampler.start();
    } catch {
      if (request !== cameraRequestRef.current) return;
      stopCamera();
      session.selectMode("timer_voice");
      setNotice(copy.previewFailed);
    }
  }, [analyzer, camera, session, stopCamera, updateAnalyzerRoi]);

  useEffect(() => {
    const preview = cameraPreviewRef.current;
    const video = videoRef.current;
    if (!preview || !video || typeof ResizeObserver === "undefined") return;
    const syncRoi = () => {
      const bounds = preview.getBoundingClientRect();
      if (!bounds.width || !bounds.height) { updateAnalyzerRoi(); return; }
      const region = (!regionMovedRef.current && defaultDripperRegion(preview)) || circleRegion(dripperRegionRef.current, bounds.width / bounds.height);
      dripperRegionRef.current = region;
      setDripperRegion(region);
      publishRegionBottom(preview, region);
      updateAnalyzerRoi(region);
    };
    const observer = new ResizeObserver(syncRoi);
    observer.observe(preview);
    video.addEventListener("loadedmetadata", syncRoi);
    video.addEventListener("resize", syncRoi);
    return () => {
      observer.disconnect();
      video.removeEventListener("loadedmetadata", syncRoi);
      video.removeEventListener("resize", syncRoi);
    };
  }, [updateAnalyzerRoi]);

  useEffect(() => {
    session.activate();
    const voiceStart = new WebVoiceStartAdapter(() => startGuidedBrew("VOICE"));
    voiceStartRef.current = voiceStart;
    const unsubscribeSession = session.subscribe(setSnapshot);
    const unsubscribeCamera = camera.subscribe(setCameraSnapshot);
    const unsubscribeExecution = session.subscribeExecution((execution) => {
      const anchor = executionAnchorRef.current;
      if (anchor === null) return;
      const result = executionPersistence.persist(brew.id, execution, anchor);
      executionSaveErrorRef.current = result.ok ? null : `${copy.timingSaveFailed} ${result.message}`;
      if (!result.ok) setNotice(`${copy.timingSaveFailed} ${result.message}`);
      else if (execution.phase === "COMPLETED") beginRecord();
      if (execution.phase === "COMPLETED") setCompletionSaveFailed(!result.ok);
    });
    const startTimer = window.setTimeout(() => {
      if (session.getSnapshot().mode === "camera") void startCamera();
    }, 0);
    const resources = new GuidedBrewResourceScope();
    resources.add(stopCamera);
    resources.add(() => session.dispose());
    resources.add(() => {
      voiceStart.dispose();
      voiceStartRef.current = null;
    });
    resources.add(() => {
      samplerUnsubscribeRef.current?.();
      samplerRef.current?.stop();
    });
    resources.add(unsubscribeCamera);
    resources.add(unsubscribeSession);
    resources.add(unsubscribeExecution);
    return () => {
      window.clearTimeout(startTimer);
      resources.dispose();
    };
  }, [beginRecord, brew.id, camera, executionPersistence, router, session, startCamera, startGuidedBrew, stopCamera]);


  function retryCompletion() {
    const anchor = executionAnchorRef.current;
    if (!anchor) return;
    const result = executionPersistence.persist(brew.id, session.getSnapshot(), anchor);
    if (result.ok) beginRecord();
    else setNotice(`${copy.timingSaveFailed} ${result.message}`);
  }

  useEffect(() => {
    if (snapshot.phase !== "BREWING") return;
    const interval = window.setInterval(() => {
      if (document.visibilityState !== "visible" || awayRef.current) return;
      if (overrunRef.current) session.observeTime(executionNow());
      else session.tick(executionNow());
    }, 250);
    return () => window.clearInterval(interval);
  }, [session, snapshot.phase]);

  const foreground = useCallback(() => {
      if (redirectingRef.current) return;
      if (document.visibilityState !== "visible") return;
      const result = inspectGuidedBrewForeground(interruption, brew.id, session, executionNow());
      if (!result.ok) {
        overrunRef.current = false;
        setOverrun(false);
        awayRef.current = false;
        setInterruptionFailed(true);
        setNotice(`${copy.interruptionFailed} ${result.message}`);
        return;
      }
      setInterruptionFailed(false);
      setNotice(null);
      if (result.state === "expired" || (result.state === "setup" && session.getSnapshot().phase === "BREWING")) {
        redirectingRef.current = true;
        executionAnchorRef.current = null;
        session.dispose(); stopCamera();
        window.location.replace(`/brew/${brew.id}/prepare`);
        return;
      }
      overrunRef.current = result.state === "overrun";
      setOverrun(overrunRef.current);
      if (overrunRef.current) setNotice(copy.overrun);
      awayRef.current = false;
    }, [brew.id, interruption, session, stopCamera]);

  useEffect(() => {
    const leave = () => {
      awayRef.current = true;
      const result = interruption.leave(brew.id);
      if (!result.ok) setNotice(result.message);
    };
    const visibility = () => {
      if (document.visibilityState === "visible") foreground();
      else leave();
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", leave);
    window.addEventListener("popstate", leave);
    window.addEventListener("pageshow", foreground);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("popstate", leave);
      window.removeEventListener("pageshow", foreground);
      interruption.leave(brew.id);
    };
  }, [brew.id, interruption, foreground]);

  function decideOverrun(finish: boolean) {
    if (startLock.current) return;
    startLock.current = true;
    const run = session.getSnapshot().runtime.runNumber;
    const result = finish ? interruption.finish(brew.id, run) : interruption.discard(brew.id, run);
    if (!result.ok) { setNotice(result.message); startLock.current = false; return; }
    executionAnchorRef.current = null;
    session.dispose(); stopCamera();
      router.replace(finish ? `/brew/${brew.id}/complete` : `/brew/${brew.id}/prepare`);
  }

  function enableVoiceStart() {
    const active = voiceStartRef.current?.start() ?? false;
    setVoiceListening(active);
    setNotice(active ? "在聽，說「開始」就會開始；也可以直接按。" : "這個瀏覽器不能用說的開始，請直接按開始。");
  }

  const runtime = snapshot.runtime;
  const stageIndex = runtime.currentStageIndex ?? 0;
  const currentStage = runtime.recipe.stages[stageIndex];
  const guidance = snapshot.currentGuidance?.message
    ?? currentStage?.guidance?.start
    ?? "把濾杯放好，準備開始。";
  const withoutCamera = snapshot.mode === "timer_voice";
  const cameraLive = !withoutCamera && cameraSnapshot.state === "ready";
  const isSetup = snapshot.phase !== "BREWING" && snapshot.phase !== "COMPLETED";
  const paused = snapshot.phase === "BREWING" && runtime.state === "paused";
  const step = brew.recipeSnapshot.steps[stageIndex];
  const bean = brew.recipeSnapshot.bean?.name;
  const title = [bean, brew.recipeSnapshot.title, brew.recipeSnapshot.dripper.value].filter(Boolean).join(" · ");
  const leaving = () => { executionAnchorRef.current = null; session.dispose(); voiceStartRef.current?.stop(); stopCamera(); };
  const setupMessage = withoutCamera || !isSetup ? null
    : cameraSnapshot.state === "requesting" ? <>正在打開鏡頭<small>不想用鏡頭，右上角可以關掉</small></>
      : cameraSnapshot.state !== "ready" ? <>{cameraMessage(cameraSnapshot)}<br /><button type="button" className="cm-live-link" onClick={() => void startCamera()}>{copy.retryCamera}</button></>
        : snapshot.phase === "READY" ? <>對準了<small>手機就放著別動，可以開始了</small></>
          : snapshot.positioning.placementConfirmed ? <>{snapshot.positioning.placementSource === "rim" ? "找到濾杯了" : "好，先別動"}<small>正在確認手機放穩了</small></>
            : <>把手機架在濾杯正上方<small>讓濾杯口落進虛線圈，差一點沒關係</small>{rimHelp && <button type="button" className="cm-live-link" onClick={() => session.confirmDripperPlacement()}>找不到？濾杯已經放在圈裡了</button>}</>;
  const message = notice !== null && !isSetup ? <>{notice}</> : setupMessage ?? (notice !== null ? <>{notice}</> : null);

  const pathPlayback = isSetup ? undefined : createPourPathPlaybackProps(step, snapshot.stageElapsedMs / 1000, pourIndexOf(brew.recipeSnapshot.steps, stageIndex));
  const pathOnDripper = cameraLive ? pathPlayback : undefined;
  const backdrop = <div ref={cameraPreviewRef} className="guided-camera-preview" data-off={cameraLive ? undefined : ""} onPointerMove={moveRegionDrag} onPointerUp={endRegionDrag} onPointerCancel={endRegionDrag}>
    {!cameraLive && <div className="cm-live-paperbg"><BrewDrawing {...brewDrawingState({ t: snapshot.elapsedMs / 1000, stageIndex, stageElapsed: snapshot.stageElapsedMs / 1000, stageCount: runtime.stages.length, running: snapshot.phase === "BREWING" && runtime.state !== "paused", total: brew.recipeSnapshot.expectedTimeSeconds.value })} /></div>}
    <video ref={videoRef} aria-label="鏡頭預覽" muted playsInline />
    {cameraLive && isSetup ? <div
      className={`guided-dripper-region guided-dripper-region-${snapshot.phase.toLowerCase()}`}
      role="group"
      tabIndex={0}
      aria-label={copy.adjustDripperRegion}
      onKeyDown={nudgeDripperRegion}
      onPointerDown={(event) => beginRegionDrag(event.target instanceof HTMLElement && event.target.closest("button") ? "resize" : "move", event)}
      style={{ left: `${dripperRegion.x * 100}%`, top: `${dripperRegion.y * 100}%`, width: `${dripperRegion.width * 100}%`, height: `${dripperRegion.height * 100}%` }}
      data-rim={snapshot.positioning.placementConfirmed ? "found" : undefined}
    >
      {/* 原型 v46 live.js：外面淡淡兩圈是容許範圍，中間虛線是濾杯口該在的位置；對準了虛線變實線、打勾 */}
      <svg className="guided-align" viewBox="-50 -50 100 100" aria-hidden="true" style={{ ["--rim" as string]: String(snapshot.positioning.rimCoverage ?? 0) }}>
        <circle className="ab" r="49.5" /><circle className="ab" r="30" /><circle className="ar" r="40" />
        <path className="tk" d="M-7 0l5 5 10-11" />
      </svg>
      <button className="guided-region-resize" type="button" aria-label={copy.resizeDripperRegion} onClick={(event) => event.preventDefault()}>↘</button></div> : null}
    {/* 原型 v46 live.js .spi：注水路線直接畫在對準好的濾杯上 */}
    {cameraLive && !isSetup && pathOnDripper && <div className="guided-path-on-dripper" aria-hidden="true"
      style={{ left: `${dripperRegion.x * 100}%`, top: `${dripperRegion.y * 100}%`, width: `${dripperRegion.width * 100}%`, height: `${dripperRegion.height * 100}%` }}>
      <PourPathGuide {...pathOnDripper} paused={runtime.state === "paused"} rim={false} />
    </div>}
  </div>;

  const settings = <>
    <button type="button" className="cm-live-chip" aria-pressed={!withoutCamera} onClick={() => { if (withoutCamera) void startCamera(); else chooseTimerVoice(); }}><i />{withoutCamera ? "不用鏡頭" : cameraLive ? "鏡頭已開" : "鏡頭"}</button>
    <button type="button" className="cm-live-chip" aria-label={sheetCopy.settings} aria-expanded={settingsOpen} onClick={() => setSettingsOpen(!settingsOpen)}>⋯</button>
    {settingsOpen && <div className="cm-live-settings">
      <button type="button" aria-pressed={speechEnabled} onClick={() => { setSpeechEnabled(!speechEnabled); session.setSpeechEnabled(!speechEnabled); }}>{sheetCopy.voice}<span>{speechEnabled ? "開" : "關"}</span></button>
      <button type="button" disabled={!speechEnabled || snapshot.currentGuidance === null} onClick={() => { session.replayGuidance(); setSettingsOpen(false); }}>再說一次<span>重播這段提示</span></button>
    </div>}
  </>;

  const actions = overrun ? <>
    <p className="cm-live-note" role="status">{copy.overrun}</p>
    <button type="button" className="cm-live-pill main" onClick={() => decideOverrun(true)}>{copy.finishAndSave}</button>
    <button type="button" className="cm-live-pill" onClick={() => decideOverrun(false)}>{copy.discard}</button>
  </> : snapshot.phase === "COMPLETED" ? completionSaveFailed ? <button type="button" className="cm-live-pill main" onClick={retryCompletion}>{copy.retryCompletion}</button> : null
    : isSetup ? <>
      {cameraLive && snapshot.phase !== "READY" && !snapshot.positioning.placementConfirmed
        ? <button type="button" className="cm-live-pill main" disabled>正在找濾杯…</button>
        : <button type="button" className="cm-live-pill main" disabled={snapshot.phase !== "READY"} onClick={() => { voiceStartRef.current?.stop(); setVoiceListening(false); startGuidedBrew("TOUCH"); }}>{snapshot.phase === "READY" ? "開始" : "正在確認…"}</button>}
      {snapshot.phase === "READY" && voiceStartSupported && <button type="button" className="cm-live-link" disabled={voiceListening} onClick={enableVoiceStart}>{voiceListening ? "在聽，說「開始」就開始" : "想用說的：按這裡，然後說「開始」"}</button>}
    </> : <>
      <button type="button" className="cm-live-pill ic" aria-label={sheetCopy.pause} onClick={() => session.pause(executionNow())}><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M6.5 4v10M11.5 4v10" /></svg></button>
      <button type="button" className="cm-live-pill main" disabled={paused || interruptionFailed} onClick={() => session.advanceStage(executionNow())}>{step?.pourMethod === "drain" ? sheetCopy.drainAction : sheetCopy.nextStage}</button>
      {interruptionFailed && <button type="button" className="cm-live-link" onClick={foreground}>{copy.retryProgress}</button>}
    </>;

  return (
    <main className="cm-live-page">
      <LiveBrewHud
        layout="full"
        paper={!cameraLive}
        haze={haze}
        title={title}
        stage={currentStage?.name ?? sheetCopy.complete}
        target={step?.targetWaterGrams}
        drain={step?.pourMethod === "drain"}
        instruction={isSetup ? (withoutCamera ? "準備好就按開始" : guidance) : guidance}
        elapsed={formatDuration(Math.floor(snapshot.elapsedMs / 1000))}
        expected={formatDuration(brew.recipeSnapshot.expectedTimeSeconds.value)}
        pourPathPlayback={undefined}
        renderPourPath={(props) => <PourPathGuide {...props} paused={runtime.state === "paused"} />}
        progress={runtime.stages.map((stage, index) => ({ id: stage.stageId, name: stage.name, current: index === stageIndex, completed: stage.completed, duration: runtime.recipe.stages[index]?.targetPourDurationMs, fraction: index === stageIndex ? snapshot.stageProgress : 0 }))}
        next={isSetup ? undefined : runtime.stages[stageIndex + 1]?.name}
        back={<BrewBackButton brewId={brew.id} onLeaving={leaving} />}
        settings={settings}
        backdrop={backdrop}
        message={message}
        actions={actions}
        overlay={haze ? <BrewTasting brewId={brew.id} live paper={!cameraLive} /> : paused && !overrun ? <LivePauseSheet onResume={() => session.resume(executionNow())} onDiscard={() => decideOverrun(false)} /> : null}
      />
      <div className="cm-live-wake"><LiveBrewWakeLock preparing={isSetup} active={snapshot.phase !== "COMPLETED"} /></div>
    </main>
  );
}
