import * as React from 'react';
import { Button as BaseButton } from '@base-ui/react/button';
import { RadioGroup as BaseRadioGroup } from '@base-ui/react/radio-group';
import { Radio } from '@base-ui/react/radio';
import { Slider } from '@base-ui/react/slider';
import { Switch } from './Switch';
import { Button } from './Button';
import { cx } from './cx';

/* ───────── 2.1：App 頁面元件（我、設定、登入、學手沖、沖煮引導）─────────
   來源：prep11 原型 v40–v46（2026-12-07）。全部只用 token，class 一律 cm- 開頭。 */

const Chevron = () => <span className="cm-set-cv" aria-hidden="true">›</span>;

/* ── 設定 ── */

/** 一組設定：上面一行小字標題（帳號、偏好、沖煮…），下面一列一列。 */
export function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="cm-set-group" aria-label={title}>
      <h4 className="cm-set-kicker">{title}</h4>
      {children}
    </section>
  );
}

/** 點了會推進下一頁的一列：左邊名稱（可加一行說明），右邊目前的值＋›。沒有 onClick 就是純顯示（例：版本）。 */
export function SettingLink({ label, hint, value, onClick }: { label: React.ReactNode; hint?: React.ReactNode; value?: React.ReactNode; onClick?: () => void }) {
  const body = (
    <>
      <span className="cm-set-label">{label}{hint && <small className="cm-set-hint">{hint}</small>}</span>
      {value != null && <em className="cm-set-value">{value}</em>}
      {onClick && <Chevron />}
    </>
  );
  return onClick
    ? <BaseButton className="cm-set-row" data-link="" onClick={onClick}>{body}</BaseButton>
    : <div className="cm-set-row">{body}</div>;
}

/** 開關的一列：整列的文字就是開關的標籤。 */
export function SettingSwitch({ label, hint, ...props }: { label: React.ReactNode; hint?: React.ReactNode } & Omit<React.ComponentProps<typeof Switch>, 'aria-label'>) {
  const id = React.useId();
  return (
    <div className="cm-set-row">
      <label className="cm-set-label" htmlFor={id}>{label}{hint && <small className="cm-set-hint">{hint}</small>}</label>
      <Switch id={id} {...props} />
    </div>
  );
}

/** 選一個的清單（語言、單位、外觀）：點一列，右邊畫出一個勾。選完通常自己退回上一頁。 */
export function PickList({ options, ...props }: { options: { value: string; label: React.ReactNode }[] } & Omit<React.ComponentProps<typeof BaseRadioGroup>, 'className' | 'children'>) {
  return (
    <BaseRadioGroup {...props} className="cm-pick">
      {options.map((o) => (
        <label key={o.value} className="cm-set-row cm-pick-row">
          <span className="cm-set-label">{o.label}</span>
          <Radio.Root value={o.value} className="cm-pick-radio">
            <Radio.Indicator keepMounted className="cm-pick-check" render={<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9" /></svg>} />
          </Radio.Root>
        </label>
      ))}
    </BaseRadioGroup>
  );
}

/** 不能復原的動作（刪除帳號）：第一次按只會變紅、改字；幾秒內再按一次才真的執行。 */
export function TwoTapDanger({ label, armedLabel, onConfirm, resetMs = 4000 }: { label: string; armedLabel: string; onConfirm: () => void; resetMs?: number }) {
  const [armed, setArmed] = React.useState(false);
  React.useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), resetMs); return () => clearTimeout(t); }, [armed, resetMs]);
  return (
    <BaseButton className="cm-danger-two" data-armed={armed ? '' : undefined} aria-live="polite"
      onClick={() => (armed ? onConfirm() : setArmed(true))}>
      {armed ? armedLabel : label}
    </BaseButton>
  );
}

/* ── 我 ── */

/** 沒登入時「我」最上面：一句歡迎（襯線）、一句好處、一顆主鈕。不要灰圈＋「還沒登入」那種設定列。 */
export function WelcomeBlock({ title, text, actionLabel, onAction }: { title: React.ReactNode; text: React.ReactNode; actionLabel: string; onAction: () => void }) {
  return (
    <div className="cm-welcome">
      <h1 className="cm-welcome-title">{title}</h1>
      <p className="cm-welcome-text">{text}</p>
      <Button size="lg" block onClick={onAction}>{actionLabel}</Button>
    </div>
  );
}

/** 登入後「我」最上面：大頭像（照片或名字第一個字）、名字（襯線）、一行小資訊。剛登入時頭像彈進來（data-entering）。 */
export function ProfileHeader({ name, meta, avatarSrc, entering }: { name: string; meta: React.ReactNode; avatarSrc?: string; entering?: boolean }) {
  return (
    <div className="cm-profile" data-entering={entering ? '' : undefined}>
      <span className="cm-avatar">{avatarSrc ? <img src={avatarSrc} alt="" /> : name.slice(0, 1).toUpperCase()}</span>
      <div><h1 className="cm-profile-name">{name}</h1><small className="cm-profile-meta">{meta}</small></div>
    </div>
  );
}

/** 你最常說的味道：第一名放大＋筆畫底線＋「說了 N 次」，其餘用斜線排成一行。不要大小不一的字雲。 */
export function WordRank({ words, max = 6 }: { words: [string, number][]; max?: number }) {
  if (!words.length) return null;
  const [[top, n], ...rest] = words;
  return (
    <div className="cm-wordrank">
      <div className="cm-wordrank-top"><span className="cm-wordrank-word">{top}<svg viewBox="0 0 80 8" preserveAspectRatio="none" aria-hidden="true"><path d="M2 5C20 2.6 50 2.4 78 4.6" /></svg></span><small>說了 {n} 次</small></div>
      {rest.length > 0 && <p className="cm-wordrank-rest">{rest.slice(0, max - 1).map(([w], i) => <React.Fragment key={w}>{i > 0 && <i aria-hidden="true">/</i>}{w}</React.Fragment>)}</p>}
    </div>
  );
}

/* ── 登入 ── */

const GoogleMark = () => (
  <svg className="cm-provider-mark" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

/** 登入方式：Google（細框，品牌色 G 是 Google 規定的，唯一允許的彩色）、Email（主鈕）、先不登入（文字）、條款一行。 */
export function AuthOptions({ title, text, onGoogle, onEmail, onLater, terms }: { title: React.ReactNode; text: React.ReactNode; onGoogle: () => void; onEmail: () => void; onLater: () => void; terms: React.ReactNode }) {
  return (
    <div className="cm-auth">
      <h2 className="cm-auth-title">{title}</h2>
      <p className="cm-auth-text">{text}</p>
      <Button variant="secondary" size="lg" block className="cm-provider" onClick={onGoogle}><GoogleMark />用 Google 繼續</Button>
      <Button size="lg" block className="cm-provider" onClick={onEmail}>用 Email 繼續</Button>
      <Button variant="text" className="cm-auth-later" onClick={onLater}>先不登入，紀錄只存在這支手機</Button>
      <p className="cm-auth-terms">{terms}</p>
    </div>
  );
}

/* ── 學手沖 ── */

/** 小實驗：整塊都是滑桿的控制區，左右撥就改值；上面放會跟著變的圖（children），下面是數值、感覺、刻度。用 Base UI Slider，鍵盤左右鍵也能調。 */
export function TrySlider({ value, onValueChange, min, max, step = 1, marks, display, feel, feelNote, hint = '左右撥', children, label }: {
  value: number; onValueChange: (v: number) => void; min: number; max: number; step?: number;
  marks: string[]; display: React.ReactNode; feel: React.ReactNode; feelNote?: React.ReactNode; hint?: string; label: string; children: React.ReactNode;
}) {
  return (
    <Slider.Root className="cm-try" value={value} min={min} max={max} step={step} aria-label={label}
      onValueChange={(v) => onValueChange(Array.isArray(v) ? v[0] : v)}>
      <div className="cm-try-head"><span className="cm-try-kick">try it</span><small>{hint}</small></div>
      <Slider.Control className="cm-try-control">
        <div className="cm-try-art">{children}</div>
        <div className="cm-try-val">{display}</div>
        <div className="cm-try-feel">{feel}{feelNote && <small>{feelNote}</small>}</div>
        <Slider.Track className="cm-try-track">
          {marks.map((m, i) => <span key={i} className="cm-try-mark" style={{ left: `${(i / (marks.length - 1)) * 100}%` }}>{m && <b>{m}</b>}</span>)}
          <Slider.Thumb className="cm-try-thumb" />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  );
}

/** 記住三件事：小字標題＋編號的短句，細線分隔。 */
export function KeepList({ title = '記住三件事', items }: { title?: string; items: React.ReactNode[] }) {
  return (
    <div className="cm-keep"><h4 className="cm-set-kicker">{title}</h4>
      <ol>{items.map((t, i) => <li key={i}><b>{i + 1}</b><span>{t}</span></li>)}</ol>
    </div>
  );
}

/** 左右滑的分頁點：目前那頁拉長成一條。 */
export function PageDots({ count, index }: { count: number; index: number }) {
  return <div className="cm-dots" role="img" aria-label={`第 ${index + 1} 頁，共 ${count} 頁`}>{Array.from({ length: count }, (_, i) => <i key={i} data-on={i === index ? '' : undefined} />)}</div>;
}

/* ── 沖煮：對準濾杯＋真實注水路線（照片頁，白線） ── */

/** 對準圈：開鏡頭、還沒開始時才出現。虛線＝濾杯口該在的位置，淡淡兩圈＝容許範圍；對準了線收實（data-locked）。放在畫面正中間、大小適中，不要撐出螢幕。 */
export function AlignRing({ cx: x, cy: y, r, tolerance = 0.12, locked }: { cx: number; cy: number; r: number; tolerance?: number; locked?: boolean }) {
  const ticks = [0, 90, 180, 270].map((a) => { const t = (a * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); return `M${x + c * r * (1 - tolerance)} ${y + s * r * (1 - tolerance)}L${x + c * r * (1 - tolerance * 1.7)} ${y + s * r * (1 - tolerance * 1.7)}`; }).join('');
  return (
    <g className="cm-align" data-locked={locked ? '' : undefined}>
      <circle className="cm-align-band" cx={x} cy={y} r={r * (1 + tolerance)} />
      <circle className="cm-align-band" cx={x} cy={y} r={r * (1 - tolerance)} />
      <circle className="cm-align-rim" cx={x} cy={y} r={r} />
      <path className="cm-align-tick" d={ticks} />
    </g>
  );
}

/** 注水路線：points 是原作者影片描下來的落點（濾杯半徑為 1，每 0.1 秒一點）。t＝這一段開始後幾秒。實線＝倒過的，虛線＝還沒倒的，圈＝壺嘴現在該在的地方，後面拖一小段尾巴。t < 0 時只畫路線、起點在呼吸（下一段要開始了）。 */
export function PourPath({ points, t, cx: x, cy: y, r, dt = 0.1 }: { points: [number, number][]; t: number; cx: number; cy: number; r: number; dt?: number }) {
  const at = (p: [number, number]) => [x + p[0] * r, y + p[1] * r] as const;
  const d = (a: [number, number][]) => a.length ? 'M' + a.map((p) => at(p).map((v) => v.toFixed(1)).join(' ')).join('L') : '';
  const going = t >= 0 && t < (points.length - 1) * dt;
  const u = Math.max(0, Math.min(points.length - 1, t / dt)), i = Math.floor(u), f = u - i, j = Math.min(points.length - 1, i + 1);
  const head: [number, number] = [points[i][0] + (points[j][0] - points[i][0]) * f, points[i][1] + (points[j][1] - points[i][1]) * f];
  const [hx, hy] = at(head), [sx, sy] = at(points[0]);
  const trail = going ? Array.from({ length: 10 }, (_, k) => { const q = Math.floor(u - (k + 1) * 1); return q >= 0 ? { p: at(points[q]), k } : null; }).filter(Boolean) as { p: readonly [number, number]; k: number }[] : [];
  return (
    <g className="cm-pour">
      <path className="cm-pour-route" d={d(points)} />
      {t >= 0 && <path className="cm-pour-done" d={d([...points.slice(0, i + 1), head])} />}
      {trail.map(({ p, k }) => <circle key={k} className="cm-pour-trail" cx={p[0]} cy={p[1]} r={2.6 * (1 - k / 10)} style={{ opacity: 0.6 * (1 - k / 10) }} />)}
      {going ? <><circle className="cm-pour-ring" cx={hx} cy={hy} r={9} /><circle className="cm-pour-head" cx={hx} cy={hy} r={3} /></>
        : t < 0 && <circle className="cm-pour-start" cx={sx} cy={sy} r={9} />}
    </g>
  );
}

