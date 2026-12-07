import * as React from 'react';
import { Button as BaseButton } from '@base-ui/react/button';
import { cx } from './cx';
import { HAND_ICONS, PEN_DIVIDER, PEN_UNDERLINE, type HandIconName, type PenPath } from './handPaths';

/* 2.0 照片頁元件：沖煮、品鑑、結尾、分享。樣式在 components.css 的「2.0 照片頁元件」段。 */

type Delay = { /** 開始畫／浮現前等幾秒 */ delay?: number };
const dvars = (p: PenPath, delay = 0) => ({ '--l': p.l, '--d': `${delay}s` }) as React.CSSProperties;

/* ── 手繪線 ── */
function Pen({ path, className, delay, still, stretch }: { path: PenPath; className?: string; still?: boolean; stretch?: boolean } & Delay) {
  return (
    <svg className={cx('cm-pen', className)} viewBox={path.vb} preserveAspectRatio={stretch ? 'none' : undefined}
      data-static={still ? '' : undefined} aria-hidden="true" focusable="false">
      <path style={dvars(path, delay)} d={path.d} />
    </svg>
  );
}

/** 段落之間的手繪分隔線，畫出來約 2.2 秒。 */
export function PenDivider({ delay, still }: Delay & { still?: boolean }) {
  return <Pen path={PEN_DIVIDER} className="cm-pen-divider" delay={delay} still={still} stretch />;
}

/** 字下的手繪底線。父層要 position: relative。 */
export function PenUnderline({ delay, still }: Delay & { still?: boolean }) {
  return <Pen path={PEN_UNDERLINE} className="cm-pen-underline" delay={delay} still={still} stretch />;
}

/** 手繪圖示：send qr card vid img plus close back house。 */
export function HandIcon({ name, size = 'md', delay, still }: { name: HandIconName; size?: 'sm' | 'md' | 'nav'; still?: boolean } & Delay) {
  const p = HAND_ICONS[name];
  return (
    <svg className="cm-pen cm-hicon" data-size={size} viewBox={p.vb} data-static={still ? '' : undefined} aria-hidden="true" focusable="false">
      <path style={dvars(p, delay)} d={p.d} />
    </svg>
  );
}

/** 圖示＋一行小字的按鈕（做成卡片、掃碼拿配方、傳給朋友、存成圖片…）。 */
export function HandIconButton({ icon, label, delay, size, ...props }:
  { icon: HandIconName; label: string; size?: 'sm' | 'md' } & Delay & Omit<React.ComponentProps<typeof BaseButton>, 'className' | 'children'>) {
  return (
    <BaseButton {...props} className="cm-hicon-btn">
      <HandIcon name={icon} size={size} delay={delay} />
      {label}
    </BaseButton>
  );
}

/** 返回（左上）與回主頁（右上）。只有圖示，一定要給 label。 */
export function NavButton({ kind, label, ...props }: { kind: 'back' | 'house'; label: string } & Omit<React.ComponentProps<'button'>, 'children'>) {
  return (
    <button type="button" aria-label={label} {...props} className={cx('cm-nav-btn', props.className)}>
      <HandIcon name={kind} size="nav" still />
    </button>
  );
}

/* ── 照片舞台 ── */
export function PhotoStage({ src, alt = '', scrim = 'bottom', blur, className, children, ...rest }:
  { src: string; alt?: string; scrim?: 'top' | 'bottom' | 'read' | 'none'; blur?: boolean } & React.ComponentProps<'div'>) {
  return (
    <div {...rest} className={cx('cm-photo', className)}>
      <img className="cm-photo-img" src={src} alt={alt} data-blur={blur ? '' : undefined} />
      {scrim !== 'none' && <div className="cm-photo-scrim" data-scrim={scrim} />}
      {children}
    </div>
  );
}

/* ── 浮現文字 ── */
/** 一段一段往上浮。外層用 <RiseGroup>，點一下就全部快速出現。 */
export function Rise({ delay = 0, as: Tag = 'div', className, style, ...rest }:
  { as?: React.ElementType } & Delay & React.HTMLAttributes<HTMLElement>) {
  return <Tag {...rest} className={cx('cm-rise', className)} style={{ ...style, '--d': `${delay}s` } as React.CSSProperties} />;
}

export function RiseGroup({ children, className, ...rest }: React.ComponentProps<'div'>) {
  const [skip, setSkip] = React.useState(false);
  return (
    <div {...rest} className={className} data-skip={skip ? '' : undefined}
      onClick={(e) => { if (!(e.target as HTMLElement).closest('button,a,input,textarea')) setSkip(true); rest.onClick?.(e); }}>
      {children}
    </div>
  );
}

/* ── 按鈕 ── */
/** 半透明小鈕：再沖一杯、加豆袋。不擋照片。 */
export function GlassPill({ on, className, ...props }: { on?: boolean } & Omit<React.ComponentProps<typeof BaseButton>, 'className'> & { className?: string }) {
  return <BaseButton {...props} data-on={on ? '' : undefined} className={cx('cm-glass-pill', className)} />;
}

/** 照片頁的主要動作（收進日誌），一頁一個。完成後 done＝變淡、文字換成「已…✓」。 */
export function OutlineButton({ done, className, ...props }: { done?: boolean } & Omit<React.ComponentProps<typeof BaseButton>, 'className'> & { className?: string }) {
  return <BaseButton {...props} data-done={done ? '' : undefined} className={cx('cm-obtn', className)} />;
}

/* ── 選項與輸入 ── */
/** 斜線選項字：沒選是淡白，選了變白並畫出底線。單選。 */
export function OptionWords<T extends string>({ options, value, onChange, label }:
  { options: readonly T[]; value: T | null; onChange: (v: T) => void; label: string }) {
  return (
    <div className="cm-options" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" role="radio" aria-checked={value === o} data-checked={value === o ? '' : undefined}
          className="cm-option" onClick={() => onChange(o)}>
          {o}
          <PenUnderline key={value === o ? 'on' : 'off'} />
        </button>
      ))}
    </div>
  );
}

/** 照片上的底線輸入框。一定要有 aria-label 或外部 label。 */
export const LineInput = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(function LineInput({ className, ...props }, ref) {
  return <input ref={ref} {...props} className={cx('cm-line-input', className)} />;
});

/* ── 通知與提示 ── */
export function Banner({ open, title, children, onOpen }: { open: boolean; title: string; children?: React.ReactNode; onOpen?: () => void }) {
  return (
    <div className="cm-banner" role="status" data-open={open ? '' : undefined} onClick={onOpen}>
      <b>{title}</b>{children}
    </div>
  );
}

/* ── QR 與豆袋 ── */
/** 很淡的 QR：沒有底、沒有字。svgPath 用 qrcode-generator（MIT）產生，fill="currentColor"。 */
export function QRMark({ svgPath, size, label = '掃碼拿這杯的配方' }: { svgPath: string; size: number; label?: string }) {
  return (
    <span className="cm-qr" role="img" aria-label={label}>
      <svg viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges"><path d={svgPath} fill="currentColor" /></svg>
    </span>
  );
}

/** 去背豆袋，小小斜放。width 預設 74（結尾頁）。 */
export function BagSticker({ src, alt, width, tilt }: { src: string; alt: string; width?: number; tilt?: number }) {
  const style = { ...(width ? { '--bag-w': `${width}px` } : {}), ...(tilt != null ? { '--bag-tilt': `${tilt}deg` } : {}) } as React.CSSProperties;
  return <img className="cm-bag" src={src} alt={alt} style={style} />;
}
