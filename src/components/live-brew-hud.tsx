import type { ReactNode } from "react";
import Image from "next/image";
import type { PourPathPlaybackProps } from "@/domain";
import { brewSheetCopy as copy } from "./brew-sheet-copy";
import "./live-brew-hud.css";

export type LiveBrewProgressStep = { id: string; name: string; current: boolean; completed: boolean; duration?: number; fraction?: number };

/** 沖煮中（原型 v46）：全螢幕照片或鏡頭，下方是這一段、要倒到幾克、時間和按鈕。 */
export function LiveBrewHud({ title, stage, target, instruction, elapsed, expected, drain = false, progress, next, actions, back, settings, pourPathPlayback, renderPourPath, backdrop, message, overlay }: {
  title: string; stage: string; target?: number; instruction: string; elapsed: ReactNode; expected: string; drain?: boolean;
  progress: LiveBrewProgressStep[]; next?: string; actions: ReactNode; back: ReactNode; settings?: ReactNode;
  pourPathPlayback?: PourPathPlaybackProps; renderPourPath?: (props: PourPathPlaybackProps) => ReactNode;
  /** 鏡頭畫面；沒有就用封面照片。 */ backdrop?: ReactNode;
  /** 畫面上方置中的提示（對準濾杯、通知）。 */ message?: ReactNode;
  /** 蓋在整個畫面上的一層（暫停）。 */ overlay?: ReactNode;
}) {
  const index = progress.findIndex(step => step.current);
  const timed = progress.every(step => step.duration !== undefined && step.duration > 0);
  const weight = (step: LiveBrewProgressStep) => timed ? step.duration ?? 0 : 1;
  const total = progress.reduce((sum, step) => sum + weight(step), 0) || 1;
  let cursor = 0;
  const marks: number[] = [];
  let done = 0;
  for (const step of progress) {
    if (cursor > 0) marks.push(cursor / total);
    done += step.completed ? weight(step) : step.current ? weight(step) * Math.min(1, Math.max(0, step.fraction ?? 0)) : 0;
    cursor += weight(step);
  }
  const filled = Math.min(1, done / total);
  return <section className="cm-live" aria-label="沖煮中">
    <div className="cm-live-bg">{backdrop ?? <Image src="/images/prepare-cover.jpg" alt="" fill priority unoptimized sizes="440px" />}</div>
    <div className="cm-live-shade" aria-hidden="true" />
    <header className="cm-live-top">{back}<span className="cm-live-ti">{title}</span>{settings}</header>
    {message && <div className="cm-live-msg" role="status">{message}</div>}
    {pourPathPlayback && renderPourPath && <div className="cm-live-path">{renderPourPath(pourPathPlayback)}</div>}
    <div className="cm-live-low">
      <p className="cm-live-k" key={stage}>{stage}{index >= 0 && progress.length > 1 ? ` · ${index + 1}/${progress.length}` : ""}</p>
      {drain ? <p className="cm-live-n cm-live-n-text">{copy.drain}</p> : target !== undefined ? <p className="cm-live-n">{target}<small>g</small></p> : null}
      <p className="cm-live-u">{instruction}</p>
      <div className="cm-live-bar" role="progressbar" aria-label="沖煮進度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(filled * 100)}>
        <i style={{ transform: `scaleX(${filled})` }} />
        {marks.map(mark => <b key={mark} style={{ left: `${mark * 100}%` }} />)}
      </div>
      <div className="cm-live-tm"><span>{elapsed}</span><small>{next ? `下一段 ${next} · ` : ""}目標 {expected}</small></div>
      <div className="cm-live-ctl">{actions}</div>
    </div>
    {overlay}
  </section>;
}

/** 暫停時蓋上來的一層：繼續、結束記下、不存了。 */
export function LivePauseSheet({ onResume, onFinish, onDiscard, heading = "先停一下", note = "計時停了，水也先別倒。", disabled }: { onResume?: () => void; onFinish?: () => void; onDiscard?: () => void; heading?: string; note?: string; disabled?: boolean }) {
  return <div className="cm-live-pz" role="dialog" aria-modal="false" aria-labelledby="cm-live-pz-h">
    <p className="cm-live-pz-k">暫停</p>
    <h2 id="cm-live-pz-h">{heading}</h2>
    <p>{note}</p>
    {onResume && <button type="button" className="first" disabled={disabled} onClick={onResume}>繼續沖<span aria-hidden="true">›</span></button>}
    {onFinish && <button type="button" disabled={disabled} onClick={onFinish}>結束，記下這杯<span aria-hidden="true">›</span></button>}
    {onDiscard && <button type="button" disabled={disabled} onClick={onDiscard}>不存了<span>這杯不記錄，回到準備</span></button>}
  </div>;
}
