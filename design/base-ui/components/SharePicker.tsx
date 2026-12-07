import * as React from 'react';
import { PenUnderline, HandIconButton } from './PhotoKit';
import type { HandIconName } from './handPaths';

/**
 * 分享選樣子：像挑相片濾鏡，左右滑或點下面小圖。
 * 規則：卡片跟著頁面風格（照片、白襯線字、手繪線）；只有選中的那張在播放；每張卡都有一個很淡的 QR。
 * 卡片本身用 Shadow DOM 或獨立 class 前綴，避免跟頁面樣式撞名。
 */
export type ShareStyle = { id: string; name: string; render: (on: boolean) => React.ReactNode; thumb: React.ReactNode; video?: boolean };
export type ShareAction = { id: string; icon: HandIconName; label: string; onPress: (style: ShareStyle) => void; needsVideo?: boolean };

export function SharePicker({ styles, actions, extra }: { styles: ShareStyle[]; actions: ShareAction[]; extra?: React.ReactNode }) {
  const [cur, setCur] = React.useState(0);
  const car = React.useRef<HTMLDivElement>(null);
  const timer = React.useRef<number | undefined>(undefined);
  const go = (i: number) => car.current?.scrollTo({ left: i * car.current.clientWidth, behavior: 'smooth' });
  const onScroll = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const el = car.current; if (el) setCur(Math.round(el.scrollLeft / el.clientWidth));
    }, 120);
  };
  const s = styles[cur];
  return (
    <div className="cm-sp cm-photo-page">
      <div className="cm-sp-name cm-title-serif" aria-live="polite">{s.name}<PenUnderline key={cur} /></div>
      <div className="cm-sp-carousel" ref={car} onScroll={onScroll}>
        {styles.map((st, i) => (
          <div key={st.id} className="cm-sp-slide" data-on={i === cur ? '' : undefined} aria-hidden={i !== cur}>{st.render(i === cur)}</div>
        ))}
      </div>
      {extra /* 例：<GlassPill>＋ 加豆袋</GlassPill>，放在卡片左下外面，不擋圖 */}
      <div className="cm-sp-strip" role="tablist" aria-label="分享樣式">
        {styles.map((st, i) => (
          <button key={st.id} type="button" role="tab" aria-selected={i === cur} data-on={i === cur ? '' : undefined}
            className="cm-sp-thumb" onClick={() => go(i)}>
            <span>{st.thumb}</span><span>{st.name}</span>
          </button>
        ))}
      </div>
      <div className="cm-sp-actions">
        {actions.map((a) => (
          <HandIconButton key={a.id} icon={a.icon} label={a.label} size="sm" disabled={a.needsVideo && !s.video}
            onClick={() => a.onPress(s)} />
        ))}
      </div>
    </div>
  );
}
