import * as React from 'react';
import { cx } from './cx';

/** 撕紙條：一個畫面最多一張（摘要、大家在沖、AI 回答）。 */
export function TornSlip({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={cx('cm-slip', className)} />;
}

/** 手寫筆記：內容由資料算出來，數值一改就跟著變；是重複資訊，所以 aria-hidden。 */
export function HandNote({ children, lang = 'en', className }: { children: React.ReactNode; lang?: 'en' | 'zh'; className?: string }) {
  return <span aria-hidden="true" data-lang={lang} className={cx('cm-hand-note', className)}>{children}</span>;
}

export interface TimelineStage { start: number; length: number }
/** 沖煮時間軸：注水段＝棕色剪紙，現在＝墨黑直線。 */
export function BrewTimeline({ stages, total, now }: { stages: TimelineStage[]; total: number; now: number }) {
  const pct = (n: number) => `${(n / total) * 100}%`;
  return (
    <div className="cm-timeline" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={now}>
      <span className="cm-timeline-track" />
      {stages.map((s, i) => (
        <span key={i} className="cm-timeline-seg cm-paper" style={{ left: pct(s.start), width: pct(s.length) }} />
      ))}
      <span className="cm-timeline-now" style={{ left: pct(now) }} />
    </div>
  );
}

/** 豆櫃入口：小豆櫃圖＋「全部 ›」。不寫包數（會變的數字不放入口）。 */
export function CabinetLink({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="cm-cabinet-link" onClick={onClick} aria-label="打開豆櫃">
      <CabinetIcon />
      全部
      <svg width="7" height="11" viewBox="0 0 7 11" aria-hidden="true"><path d="M1 1l4.5 4.5L1 10" stroke="currentColor" strokeWidth={1.2} fill="none" /></svg>
    </button>
  );
}

function CabinetIcon() {
  // 圖示內的顏色是插畫素材（剪紙豆袋），用語意 token 的 CSS 變數
  return (
    <svg width="30" height="26" viewBox="0 0 30 26" aria-hidden="true">
      <path d="M2 1.5h26M2 1.5v23M28 1.5v23M2 12.5h26M2 24.5h26" stroke="var(--color-secondary)" strokeWidth={1.3} fill="none" strokeLinecap="round" />
      <g filter="url(#cm-pap)">
        <rect x="5.5" y="5" width="5" height="7" fill="var(--color-paper-kraft)" />
        <rect x="12" y="6" width="4.5" height="6" fill="var(--color-paper-sage)" />
        <rect x="18" y="5" width="5" height="7" fill="var(--color-paper-rust)" />
        <rect x="6" y="17" width="4.5" height="7" fill="var(--color-primary)" />
        <rect x="12" y="16.5" width="5" height="7.5" fill="var(--color-paper-bean)" />
        <rect x="18.5" y="17.5" width="4.5" height="6.5" fill="var(--color-text)" />
      </g>
    </svg>
  );
}
