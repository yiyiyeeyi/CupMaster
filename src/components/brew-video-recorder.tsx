"use client";
import { useEffect } from "react";
import type { Brew } from "@/domain";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { getBrewVideo, pickVideoMimeType, pruneExpiredBrewVideos, saveBrewVideo } from "@/infrastructure/media/brew-video-store";

export type BrewRecordingState = "recording" | "paused" | "off";
/** 真的在錄才會說在錄：沖煮畫面用它顯示「錄影中」。 */
export const BREW_RECORDING_EVENT = "cupmaster:brew-recording";
const MAX_MS = 15 * 60_000;
const BITRATE = 2_500_000; // 之後要拿錄影來畫注水路徑，畫質留高一點
const keepable = (brew: Brew | null) => !!brew?.startedAt && (brew.executionStatus === "in_progress" || brew.executionStatus === "paused" || brew.executionStatus === "completed");

/** 沖煮中：開著鏡頭時，從按「開始」錄到沖完，存在這支手機上（brew-video-store）。
 *  沒開鏡頭、瀏覽器不能錄，就不錄；錄影失敗不影響沖煮和保存。暫停時錄影也暫停。
 *  按「離開」（這杯不記錄）會把這段錄影丟掉。 */
export function BrewVideoRecorder({ brewId }: { brewId: string }) {
  useEffect(() => {
    const repository = new LocalBrewRepository();
    const readBrew = () => { const read = repository.getById(brewId); return read.ok ? read.value : null; };
    let recorder: MediaRecorder | null = null, chunks: Blob[] = [], mime = "", recordedAt = "";
    let startMs = 0, pausedMs = 0, pauseAt = 0, closed = false, hasVideo = false, unsupported = false;
    void pruneExpiredBrewVideos();
    void getBrewVideo(brewId).then(video => { if (video) hasVideo = true; });

    const close = (keep: boolean) => {
      const current = recorder;
      if (!current || closed) return;
      closed = true;
      const durationSeconds = Math.max(0, Math.round((Date.now() - startMs - pausedMs - (current.state === "paused" ? Date.now() - pauseAt : 0)) / 1000));
      const store = () => {
        const blob = new Blob(chunks, { type: mime.split(";")[0] });
        chunks = [];
        if (!keep || blob.size === 0 || !keepable(readBrew())) return;
        hasVideo = true;
        void saveBrewVideo({ brewId, video: blob, mimeType: mime, recordedAt, durationSeconds });
      };
      if (current.state === "inactive") store();
      else { current.onstop = store; try { current.stop(); } catch { store(); } }
    };
    /** 這一輪不算（按了離開）：丟掉錄到的，下一輪重新開始時可以再錄。 */
    const discard = () => { close(false); recorder = null; closed = false; pausedMs = 0; };

    const tick = () => {
      const brew = readBrew();
      if (recorder) {
        if (!brew || !brew.startedAt || brew.executionStatus === "not_started" || brew.executionStatus === "abandoned") { discard(); return; }
        if (closed) return;
        if (brew.executionStatus === "completed" || Date.now() - startMs > MAX_MS) { close(true); return; }
        try {
          if (brew.executionStatus === "paused" && recorder.state === "recording") { recorder.pause(); pauseAt = Date.now(); }
          else if (brew.executionStatus !== "paused" && recorder.state === "paused") { recorder.resume(); pausedMs += Date.now() - pauseAt; }
        } catch { /* 暫停失敗就照錄 */ }
        return;
      }
      if (unsupported || hasVideo || !brew?.startedAt || brew.executionStatus !== "in_progress" || typeof MediaRecorder === "undefined") return;
      const video = document.querySelector<HTMLVideoElement>('video[aria-label="鏡頭預覽"]');
      const stream = video?.srcObject instanceof MediaStream ? video.srcObject : null;
      if (!stream || !stream.getVideoTracks().some(track => track.readyState === "live")) return;
      const type = pickVideoMimeType(candidate => MediaRecorder.isTypeSupported(candidate));
      if (!type) { unsupported = true; return; }
      try { recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: BITRATE }); }
      catch { unsupported = true; return; }
      mime = recorder.mimeType || type; chunks = []; recordedAt = new Date().toISOString(); startMs = Date.now(); pausedMs = 0;
      recorder.ondataavailable = event => { if (event.data.size > 0) chunks.push(event.data); };
      try { recorder.start(1000); } catch { recorder = null; unsupported = true; }
    };

    let told: BrewRecordingState = "off";
    const tell = () => {
      const state: BrewRecordingState = !recorder || closed || recorder.state === "inactive" ? "off" : recorder.state;
      if (state !== told) { told = state; window.dispatchEvent(new CustomEvent(BREW_RECORDING_EVENT, { detail: state })); }
    };
    const timer = window.setInterval(() => { tick(); tell(); }, 1000);
    return () => { window.clearInterval(timer); close(true); };
  }, [brewId]);
  return null;
}
