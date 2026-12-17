"use client";
import { useEffect, useRef, useState } from "react";
import { BREW_VIDEO_EVENT, getBrewVideo, pruneExpiredBrewVideos, saveVideoToDevice, videoExpiresAt, type BrewVideo } from "@/infrastructure/media/brew-video-store";
import "./brew-video.css";

function useBrewVideo(brewId: string): { video: BrewVideo; url: string } | null {
  const [state, setState] = useState<{ video: BrewVideo; url: string } | null>(null);
  useEffect(() => {
    let alive = true, url = "";
    const load = () => void getBrewVideo(brewId).then(video => {
      if (!alive) return;
      if (url) URL.revokeObjectURL(url);
      url = video ? URL.createObjectURL(video.video) : "";
      setState(video ? { video, url } : null);
    });
    void pruneExpiredBrewVideos();
    load();
    const onChange = (event: Event) => { if (event instanceof CustomEvent && event.detail === brewId) load(); };
    window.addEventListener(BREW_VIDEO_EVENT, onChange);
    return () => { alive = false; window.removeEventListener(BREW_VIDEO_EVENT, onChange); if (url) URL.revokeObjectURL(url); };
  }, [brewId]);
  return state;
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;

/** 這杯的錄影：封面左下的播放鈕，點開全螢幕看，可以存到手機。沒有錄影就什麼都不顯示。 */
export function BrewVideoPlayer({ brewId }: { brewId: string }) {
  const found = useBrewVideo(brewId);
  const dialog = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  if (!found) return null;
  const { video, url } = found;
  const until = videoExpiresAt(video.recordedAt);
  const open = () => { setNote(null); dialog.current?.showModal(); };
  const shut = () => { dialog.current?.querySelector("video")?.pause(); dialog.current?.close(); };
  const save = async () => {
    setSaving(true);
    const result = await saveVideoToDevice(video);
    setSaving(false);
    setNote(result === "downloaded" ? "已下載到這支手機。" : result === "failed" ? "沒存成，再試一次。" : null);
  };

  return <>
    <button type="button" className="cm-vid-play" onClick={open} aria-label={`看這杯的錄影，${clock(video.durationSeconds)}`}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 5.2v9.6l7.6-4.8z" /></svg>
      <span>{clock(video.durationSeconds)}</span>
    </button>
    <dialog ref={dialog} className="cm-vid" aria-label="這杯的錄影" onClose={() => dialog.current?.querySelector("video")?.pause()}>
      <video src={url} controls playsInline preload="metadata" />
      <button type="button" className="cm-vid-x" aria-label="關閉" onClick={shut}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>
      </button>
      <div className="cm-vid-bar">
        <button type="button" className="cm-vid-save" disabled={saving} onClick={() => void save()}>{saving ? "正在存…" : "存到手機"}</button>
        <p role="status">{note ?? `${until.getMonth() + 1} 月 ${until.getDate()} 日後從 App 刪掉`}</p>
      </div>
    </dialog>
  </>;
}
