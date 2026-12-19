"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { FREE_DRIPPERS, FREE_FILTERS, GRIND_SIZES, POUR_METHODS, approximateGrind, emptyFreeBrewNotes, fineDetails, movePour, pourPlan, withMethod, type FreeBrewNotes, type LastCup } from "@/domain/free-brew-notes";
import { BeanBag } from "./bean-bag";

type NumberKey = "dose" | "water" | "temperature";
export type NotesPanel = { kind: "bean" | "grind" | "dripper" | "how" | "note" } | { kind: "number"; key: NumberKey };
export interface NotesBean { id: string; name: string }
interface Editing { notes: FreeBrewNotes; onChange: (notes: FreeBrewNotes) => void; }

/** 刻度：尺只走常用的範圍，直接打字可以更大或更小（min／max 是存得下的範圍）。 */
interface Scale { name: string; unit: string; from: number; to: number; step: number; min: number; max: number; first: number }
const SCALE: Record<NumberKey, Scale> = {
  dose: { name: "粉", unit: "g", from: 5, to: 40, step: .1, min: .5, max: 100, first: 15 },
  water: { name: "水", unit: "g", from: 50, to: 600, step: 5, min: 1, max: 2000, first: 240 },
  temperature: { name: "水溫", unit: "°", from: 80, to: 100, step: 1, min: 20, max: 110, first: 92 },
};
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
const short = (name: string) => name.length > 14 ? `${name.slice(0, 13)}…` : name;

/** 一句話：點哪個詞就換哪個。淡的是上次那杯，不碰不會存。開始前和沖完都是這一句。 */
export function NotesSentence({ notes, last, onOpen }: { notes: FreeBrewNotes; last: LastCup; onOpen: (panel: NotesPanel) => void }) {
  const word = (name: string, value: string | null, before: string | null, unknown: string, panel: NotesPanel) =>
    <button type="button" className={value === null ? "is-pale" : undefined} aria-label={value !== null ? `${name}：${value}` : `${name}：還沒填${before ? `，上次 ${before}` : ""}`} onClick={() => onOpen(panel)}>{value ?? before ?? unknown}</button>;
  const unit = (value: number | null, after: string) => value === null ? null : `${value} ${after}`;
  const setting = notes.grinderSetting.trim(), onlySetting = !notes.grindSize && !!setting, fine = fineDetails(notes), note = notes.note.trim();
  return <>
    <p className="cm-fn-sen">
      {word("豆子", notes.bean && short(notes.bean.name), last.bean && short(last.bean), "哪包豆子", { kind: "bean" })}<span>，<br /></span>
      {word("粉", unit(notes.dose, "克粉"), unit(last.dose, "克粉"), "幾克粉", { kind: "number", key: "dose" })}<span>，</span>{word("水", unit(notes.water, "克水"), unit(last.water, "克水"), "幾克水", { kind: "number", key: "water" })}<span>，<br />{!onlySetting && "磨"}</span>
      {word("粗細", notes.grindSize ?? (setting || null), last.grindSize, "多細", { kind: "grind" })}<span>，</span>{word("水溫", unit(notes.temperature, "度"), unit(last.temperature, "度"), "幾度", { kind: "number", key: "temperature" })}<span>，<br /></span>
      {word("濾杯", notes.dripper && short(notes.dripper), last.dripper && short(last.dripper), "什麼濾杯", { kind: "dripper" })}<span>，</span>{word("怎麼沖", notes.method, last.method, "怎麼沖", { kind: "how" })}<span>。</span>
    </p>
    {fine && <p className="cm-fn-fine">{fine}</p>}
    {note && <button type="button" className="cm-fn-said" aria-label={`筆記：${note}`} onClick={() => onOpen({ kind: "note" })}>{note}</button>}
  </>;
}

/** 下面那排按鈕裡的筆：點了寫筆記。 */
export function NotesPen({ onOpen }: { onOpen: (panel: NotesPanel) => void }) {
  return <button type="button" className="cm-live-pill ic" aria-label="筆記" onClick={() => onOpen({ kind: "note" })}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 16.5l.8-3.6L13.6 3.6a1.6 1.6 0 0 1 2.3 0l.5.5a1.6 1.6 0 0 1 0 2.3L7.1 15.7zM12.2 5l2.8 2.8" /></svg></button>;
}

/** 起霧的鏡頭上直接放選項：選了就算，「好」收起來，「清掉」回到沒寫。 */
function Glass({ title, onClear, onClose, children }: { title: string; onClear: () => void; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), id = useId();
  useLayoutEffect(() => { if (!box.current?.contains(document.activeElement)) box.current?.focus({ preventScroll: true }); }, []);
  return <div className="cm-fn-glass cm-fn-fog" ref={box} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} onKeyDown={event => { if (event.key === "Escape") onClose(); }}>
    <h2 id={id}>{title}</h2>
    {children}
    <div className="cm-fn-act"><button type="button" className="cm-fn-clr" onClick={() => { onClear(); onClose(); }}>清掉</button><button type="button" className="cm-fn-big" onClick={onClose}>好</button></div>
  </div>;
}

const NOTE_WORDS = [["攪拌", "攪拌"], ["手沖壺", "手沖壺"], ["冰塊", "冰塊"], ["用什麼水", "水"], ["處理法", "處理法"]] as const;

/** 點一個詞之後出現的：挑一包豆子、粗細、濾杯、沖法，滑一把刻度，或寫筆記。 */
export function NotesPicker({ panel, notes, onChange, last, beans, onClose }: Editing & { panel: NotesPanel; last: LastCup; beans: readonly NotesBean[]; onClose: () => void }) {
  if (panel.kind === "number") {
    const { key } = panel, scale = SCALE[key];
    return <Dial scale={scale} title={scale.name} start={notes[key] ?? last[key] ?? scale.first} onClose={onClose} onSet={value => onChange({ ...notes, [key]: value })} />;
  }
  if (panel.kind === "bean") return <Glass title="豆子" onClose={onClose} onClear={() => onChange({ ...notes, bean: null })}>
    {beans.length > 0 && <div className="cm-fn-bags">{beans.map(bean => <button type="button" key={bean.id} aria-pressed={notes.bean?.id === bean.id} onClick={() => { onChange({ ...notes, bean: { id: bean.id, name: bean.name } }); onClose(); }}><BeanBag beanId={bean.id} name={bean.name} /><span>{bean.name}</span></button>)}</div>}
    <OwnWords label="自己寫豆子" hint="自己寫，例如 衣索比亞 日曬" max={60} value={notes.bean && !notes.bean.id ? notes.bean.name : ""} onWrite={name => onChange({ ...notes, bean: name ? { id: null, name } : null })} />
  </Glass>;
  if (panel.kind === "grind") {
    const near = notes.grindSize ? null : approximateGrind(notes.grinderSetting);
    return <Glass title="粗細" onClose={onClose} onClear={() => onChange({ ...notes, grindSize: null, grinderSetting: "" })}>
      <div className="cm-fn-gr">{GRIND_SIZES.map((name, index) => <button type="button" key={name} data-near={near === name ? "" : undefined} aria-label={near === name ? `${name}，大概是這個` : name} aria-pressed={notes.grindSize === name} onClick={() => onChange({ ...notes, grindSize: notes.grindSize === name ? null : name })}><Grains size={index} />{name}</button>)}</div>
      <OwnWords label="磨豆機幾格" hint="磨豆機幾格，例如 C40 24 格" max={40} value={notes.grinderSetting} onWrite={grinderSetting => onChange({ ...notes, grinderSetting })} />
    </Glass>;
  }
  if (panel.kind === "dripper") return <Glass title="濾杯" onClose={onClose} onClear={() => onChange({ ...notes, dripper: null, filter: null })}>
    <div className="cm-fn-pick">{FREE_DRIPPERS.map(name => <button type="button" key={name} aria-pressed={notes.dripper === name} onClick={() => onChange({ ...notes, dripper: notes.dripper === name ? null : name })}>{name}</button>)}</div>
    <OwnWords label="自己寫濾杯" hint="自己寫" max={60} options={FREE_DRIPPERS} value={notes.dripper ?? ""} onWrite={dripper => onChange({ ...notes, dripper: dripper || null })} />
    <h3>濾紙</h3>
    <div className="cm-fn-pick is-small">{FREE_FILTERS.map(name => <button type="button" key={name} aria-pressed={notes.filter === name} onClick={() => onChange({ ...notes, filter: notes.filter === name ? null : name })}>{name}</button>)}</div>
    <OwnWords label="自己寫濾紙" hint="自己寫" max={60} options={FREE_FILTERS} value={notes.filter ?? ""} onWrite={filter => onChange({ ...notes, filter: filter || null })} />
  </Glass>;
  if (panel.kind === "note") return <NotePanel notes={notes} onChange={onChange} onClose={onClose} />;
  return <Glass title="怎麼沖" onClose={onClose} onClear={() => onChange({ ...notes, method: null, pours: emptyFreeBrewNotes().pours })}>
    {POUR_METHODS.map(({ name, levels }) => <button type="button" className="cm-fn-way" key={name} aria-pressed={notes.method === name} onClick={() => onChange(withMethod(notes, notes.method === name ? null : name))}><PourSteps levels={levels} />{name}</button>)}
    <OwnWords label="自己寫沖法" hint="自己寫，例如 4 段" max={40} options={METHOD_NAMES} value={notes.method ?? ""} onWrite={method => onChange(withMethod(notes, method || null))} />
    <PourCurve notes={notes} onChange={onChange} lastWater={last.water} />
  </Glass>;
}
const METHOD_NAMES = POUR_METHODS.map(item => item.name);

function NotePanel({ notes, onChange, onClose }: Editing & { onClose: () => void }) {
  const area = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => { const el = area.current; el?.focus(); el?.setSelectionRange(el.value.length, el.value.length); }, []);
  const add = (word: string) => { const before = notes.note.trimEnd(); onChange({ ...notes, note: `${before && `${before}，`}${word} `.slice(0, 600) }); area.current?.focus(); };
  return <Glass title="筆記" onClose={onClose} onClear={() => onChange({ ...notes, note: "" })}>
    <textarea ref={area} className="cm-fn-own" aria-label="筆記" maxLength={600} value={notes.note} onChange={event => onChange({ ...notes, note: event.target.value })} />
    <div className="cm-fn-pick is-small">{NOTE_WORDS.map(([label, word]) => <button type="button" key={label} onClick={() => add(word)}>{label}</button>)}</div>
  </Glass>;
}

const WIDE = 342, TALL = 190;
/** 每次倒多少：淡的點是大概的樣子，拖過才算自己寫的。鍵盤用方向鍵也能調。 */
function PourCurve({ notes, onChange, lastWater }: Editing & { lastWater: number | null }) {
  const plan = pourPlan(notes, lastWater), svg = useRef<SVGSVGElement>(null), [picked, setPicked] = useState(1);
  const [drag, setDrag] = useState<{ x: number; y: number; seconds: number; grams: number; most: number; long: number } | null>(null);
  if (!plan.length) return null;
  const at = Math.min(picked, plan.length - 1), end = plan[plan.length - 1];
  const most = drag?.most ?? Math.max(notes.water ?? lastWater ?? 0, end.toGrams) * 1.15, long = drag?.long ?? Math.max(160, end.startSeconds + 40);
  const x = (seconds: number) => 12 + seconds / long * (WIDE - 24), y = (grams: number) => TALL - 28 - grams / most * (TALL - 52);
  const line = plan.map((pour, index) => `L${x(pour.startSeconds)} ${y(plan[index - 1]?.toGrams ?? 0)}L${x(pour.startSeconds + 8)} ${y(pour.toGrams)}`).join("");
  const point = (event: PointerEvent) => { const box = svg.current?.getBoundingClientRect(); return box ? { x: (event.clientX - box.left) / box.width * WIDE, y: (event.clientY - box.top) / box.height * TALL } : null; };
  const down = (event: PointerEvent<SVGSVGElement>) => {
    const p = point(event);
    if (!p) return;
    const far = plan.map(pour => Math.hypot(x(pour.startSeconds + 8) - p.x, y(pour.toGrams) - p.y)), near = far.indexOf(Math.min(...far));
    if (far[near] > 52) return;
    setPicked(near); setDrag({ ...p, seconds: plan[near].startSeconds, grams: plan[near].toGrams, most, long });
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<SVGSVGElement>) => {
    const p = drag && point(event);
    if (!p || (!plan[at].own && Math.hypot(p.x - drag.x, p.y - drag.y) < 4)) return;
    onChange(movePour(notes, lastWater, at, drag.seconds + (p.x - drag.x) / (WIDE - 24) * long, drag.grams - (p.y - drag.y) / (TALL - 52) * most));
  };
  const keys = (event: KeyboardEvent, index: number) => {
    const step = { ArrowUp: [0, 5], ArrowDown: [0, -5], ArrowLeft: [-5, 0], ArrowRight: [5, 0] }[event.key];
    if (!step) return;
    event.preventDefault(); setPicked(index);
    onChange(movePour(notes, lastWater, index, plan[index].startSeconds + step[0], plan[index].toGrams + step[1]));
  };
  const said = (index: number) => `${index ? `${clock(plan[index].startSeconds)} ` : ""}倒到 ${plan[index].toGrams} 克`;
  return <>
    <p className="cm-fn-say" data-own={plan[at].own ? "" : undefined}>第 {at + 1} 次，{said(at)}</p>
    <svg className="cm-fn-curve" ref={svg} viewBox={`0 0 ${WIDE} ${TALL}`} role="group" aria-label="每次倒多少" onPointerDown={down} onPointerMove={move} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}>
      <path className="is-base" d={`M${x(0)} ${y(0)}H${x(long)}`} /><path d={`M${x(0)} ${y(0)}${line}L${x(long)} ${y(end.toGrams)}`} />
      {plan.map((pour, index) => <g key={index} role="slider" tabIndex={0} aria-label={`第 ${index + 1} 次`} aria-valuenow={pour.toGrams} aria-valuetext={said(index)} data-own={pour.own ? "" : undefined} data-on={index === at ? "" : undefined} onKeyDown={event => keys(event, index)}>
        <circle cx={x(pour.startSeconds + 8)} cy={y(pour.toGrams)} r={index === at ? 13 : 8} />
        {index !== at && <text x={x(pour.startSeconds + 8)} y={y(pour.toGrams) - 15} textAnchor="middle">{pour.toGrams}</text>}
        <text className="is-time" x={x(pour.startSeconds)} y={TALL - 6} textAnchor={index ? "middle" : "start"}>{clock(pour.startSeconds)}</text>
      </g>)}
    </svg>
  </>;
}

/** 自己打字的一行：邊打邊記。改點 `options` 裡的，這行就空下來。 */
function OwnWords({ label, hint, max, value, options = [], onWrite }: { label: string; hint: string; max: number; value: string; options?: readonly string[]; onWrite: (text: string) => void }) {
  const chosen = options.includes(value) ? "" : value, [text, setText] = useState(chosen);
  return <input className="cm-fn-own" placeholder={hint} aria-label={label} maxLength={max} autoComplete="off" enterKeyHint="done" value={text.trim() === value.trim() ? text : chosen} onChange={event => { setText(event.target.value); onWrite(event.target.value.trim()); }} onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.blur(); } }} />;
}

const TICK = 12, show = (value: number) => String(Number(value.toFixed(1)));
/** 大數字＋一把可以滑的刻度：停下來會卡在格子上，大數字也可以直接打。 */
function Dial({ scale, title, start, onSet, onClose }: { scale: Scale; title: string; start: number; onSet: (value: number | null) => void; onClose: () => void }) {
  const [text, setText] = useState(() => show(start)), ruler = useRef<HTMLDivElement>(null), id = useId();
  const byHand = useRef(false), touching = useRef(false), settle = useRef<number | undefined>(undefined), [opened] = useState(start);
  const count = Math.round((scale.to - scale.from) / scale.step), every = scale.step === 1 ? 5 : 10;
  const typed = Number(text.replace(",", ".")), valid = text.trim() !== "" && Number.isFinite(typed) && typed >= scale.min && typed <= scale.max;
  const place = (value: number) => { byHand.current = false; if (ruler.current) ruler.current.scrollLeft = Math.round((value - scale.from) / scale.step) * TICK; };
  useLayoutEffect(() => { if (ruler.current) ruler.current.scrollLeft = Math.round((opened - scale.from) / scale.step) * TICK; }, [opened, scale]);
  useEffect(() => () => window.clearTimeout(settle.current), []);
  const snap = () => {
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const el = ruler.current;
      if (!el || touching.current || !byHand.current) return;
      const left = Math.round(el.scrollLeft / TICK) * TICK;
      if (Math.abs(left - el.scrollLeft) > .5) el.scrollTo({ left, behavior: "smooth" });
    }, 140);
  };
  const type = (next: string) => { setText(next); const value = Number(next.replace(",", ".")); if (next.trim() && Number.isFinite(value)) place(value); };
  const ok = () => { if (!valid) return; onSet(Number(typed.toFixed(1))); onClose(); };
  return <div className="cm-fn-dial cm-fn-fog" role="dialog" aria-modal="true" aria-labelledby={id} onKeyDown={event => { if (event.key === "Escape") onClose(); }}>
    <div className="cm-fn-dial-in">
      <p id={id}>{title}</p>
      <div className="cm-fn-num"><input inputMode="decimal" autoComplete="off" maxLength={6} aria-labelledby={id} aria-invalid={!valid} style={{ width: `${Math.max(1, text.length) + .15}ch` }} value={text} onFocus={event => event.currentTarget.select()} onChange={event => type(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }} /><i>{scale.unit}</i></div>
      <div className="cm-fn-rul"><div ref={ruler} aria-hidden="true" data-no-drag
        onPointerDown={() => { byHand.current = true; if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); }} onWheel={() => { byHand.current = true; }}
        onTouchStart={() => { touching.current = true; }} onTouchEnd={() => { touching.current = false; snap(); }} onTouchCancel={() => { touching.current = false; snap(); }}
        onScroll={event => { if (!byHand.current) return; const index = Math.max(0, Math.min(count, Math.round(event.currentTarget.scrollLeft / TICK))); setText(show(scale.from + index * scale.step)); snap(); }}>
        <div className="cm-fn-trk" style={{ width: count * TICK }}>{Array.from({ length: Math.floor(count / every) + 1 }, (_, index) => <span key={index} style={{ left: index * every * TICK }}>{show(scale.from + index * every * scale.step)}</span>)}</div>
      </div></div>
      <div className="cm-fn-act"><button type="button" className="cm-fn-clr" onClick={() => { onSet(null); onClose(); }}>清掉</button><button type="button" className="cm-fn-big" disabled={!valid} onClick={ok}>好</button></div>
    </div>
  </div>;
}

const GRAIN = [1.5, 2.2, 3.1, 4.2, 5.6];
function Grains({ size }: { size: number }) {
  return <svg viewBox="0 0 52 52" aria-hidden="true">{Array.from({ length: 19 }, (_, index) => { const turn = index * 2.4, out = 4.9 * Math.sqrt(index); return <circle key={index} cx={(26 + out * Math.cos(turn)).toFixed(2)} cy={(26 + out * Math.sin(turn)).toFixed(2)} r={(GRAIN[size] * (.78 + .1 * (index % 4)) / 1.25).toFixed(2)} />; })}</svg>;
}
function PourSteps({ levels }: { levels: readonly number[] | null }) {
  const wide = 80 / (levels?.length ?? 1);
  const path = levels ? `M2 42${levels.map((level, index) => `L${2 + wide * (index + .3)} ${42 - 38 * level}H${2 + wide * (index + 1)}`).join("")}` : "M2 42L82 4";
  return <svg viewBox="0 0 84 44" aria-hidden="true"><path d={path} /></svg>;
}
