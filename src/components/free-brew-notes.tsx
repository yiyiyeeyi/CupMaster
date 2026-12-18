"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { FREE_DRIPPERS, GRIND_SIZES, POUR_METHODS, blankPours, withMethod, type FreeBrewNotes, type LastCup } from "@/domain/free-brew-notes";
import { BeanBag } from "./bean-bag";
import { useBottomSheet } from "./use-bottom-sheet";

type NumberKey = "dose" | "water" | "temperature";
export type NotesPanel = { kind: "bean" | "grind" | "dripper" | "how" } | { kind: "number"; key: NumberKey } | { kind: "pour"; index: number; key: "startSeconds" | "toGrams" };
export interface NotesBean { id: string; name: string }
interface Editing { notes: FreeBrewNotes; onChange: (notes: FreeBrewNotes) => void; }

/** 刻度：尺只走常用的範圍，直接打字可以更大或更小（min／max 是存得下的範圍）。 */
interface Scale { name: string; unit: string; from: number; to: number; step: number; min: number; max: number; first: number }
const SCALE: Record<NumberKey | "startSeconds" | "toGrams", Scale> = {
  dose: { name: "粉", unit: "g", from: 5, to: 40, step: .1, min: .5, max: 100, first: 15 },
  water: { name: "水", unit: "g", from: 50, to: 600, step: 5, min: 1, max: 2000, first: 240 },
  temperature: { name: "水溫", unit: "°", from: 80, to: 100, step: 1, min: 20, max: 110, first: 92 },
  startSeconds: { name: "開始", unit: "秒", from: 0, to: 360, step: 5, min: 0, max: 3600, first: 0 },
  toGrams: { name: "倒到", unit: "g", from: 10, to: 600, step: 5, min: 1, max: 2000, first: 60 },
};
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
const short = (name: string) => name.length > 14 ? `${name.slice(0, 13)}…` : name;

/** 開始前的那一句話：點哪個詞就換哪個。淡的是上次那杯，不碰不會存。 */
export function NotesSentence({ notes, last, onOpen }: { notes: FreeBrewNotes; last: LastCup; onOpen: (panel: NotesPanel) => void }) {
  const word = (name: string, value: string | null, before: string | null, unknown: string, panel: NotesPanel) =>
    <button type="button" className={value === null ? "is-pale" : undefined} aria-label={value !== null ? `${name}：${value}` : `${name}：還沒填${before ? `，上次 ${before}` : ""}`} onClick={() => onOpen(panel)}>{value ?? before ?? unknown}</button>;
  const grams = (value: number | null) => value === null ? null : `${value} 克`, degrees = (value: number | null) => value === null ? null : `${value} 度`;
  return <p className="cm-fn-sen">
    {word("豆子", notes.bean && short(notes.bean.name), last.bean && short(last.bean), "哪包豆子", { kind: "bean" })}<span>，</span>{word("粉", grams(notes.dose), grams(last.dose), "幾克", { kind: "number", key: "dose" })}<span>，<br />磨</span>{word("粗細", notes.grindSize, last.grindSize, "多細", { kind: "grind" })}<span>，</span>{word("水溫", degrees(notes.temperature), degrees(last.temperature), "幾度", { kind: "number", key: "temperature" })}<span>，<br /></span>{word("水", grams(notes.water), grams(last.water), "多少", { kind: "number", key: "water" })}<span>水，</span>{word("怎麼沖", notes.method, last.method, "怎麼沖", { kind: "how" })}<span>。</span>
  </p>;
}

/** 一格一行的那張表。每一段和自由寫的地方只有點了「寫細一點」才出現。 */
export function NotesRows({ notes, onChange, onOpen, detailed, onDetail }: Editing & { onOpen: (panel: NotesPanel) => void; detailed: boolean; onDetail: () => void }) {
  const row = (name: string, value: string | number | null, unit: string, panel: NotesPanel, sub = "") =>
    <button type="button" className="cm-fn-ln" onClick={() => onOpen(panel)}><span>{name}{sub && <em>{sub}</em>}</span><b className={value === null ? "is-none" : undefined}>{value ?? "—"}{value !== null && unit && <i>{unit}</i>}</b></button>;
  return <>
    {row("豆子", notes.bean?.name ?? null, "", { kind: "bean" })}
    {row("粉", notes.dose, "g", { kind: "number", key: "dose" })}
    {row("粗細", notes.grindSize ?? (notes.grinderSetting || null), "", { kind: "grind" }, notes.grindSize ? notes.grinderSetting : "")}
    {row("濾杯", notes.dripper, "", { kind: "dripper" })}
    {row("水", notes.water, "g", { kind: "number", key: "water" })}
    {row("水溫", notes.temperature, "°", { kind: "number", key: "temperature" })}
    {row("怎麼沖", notes.method, "", { kind: "how" })}
    {detailed ? <>
      {notes.pours.map((pour, index) => <div className="cm-fn-pour" key={index}>
        <span>第 {index + 1} 段</span>
        <button type="button" className={pour.startSeconds === null ? "is-none" : undefined} aria-label={`第 ${index + 1} 段，幾秒開始`} onClick={() => onOpen({ kind: "pour", index, key: "startSeconds" })}>{pour.startSeconds === null ? "—" : clock(pour.startSeconds)}</button>
        <button type="button" className={pour.toGrams === null ? "is-none" : undefined} aria-label={`第 ${index + 1} 段，倒到幾克`} onClick={() => onOpen({ kind: "pour", index, key: "toGrams" })}>{pour.toGrams === null ? "—" : <>{pour.toGrams}<i>g</i></>}</button>
      </div>)}
      <div className="cm-fn-two">
        {notes.pours.length < 12 && <button type="button" className="cm-fn-txt" onClick={() => onChange({ ...notes, pours: [...notes.pours, { startSeconds: null, toGrams: null }] })}>＋ 加一段</button>}
        {notes.pours.length > 0 && <button type="button" className="cm-fn-txt" onClick={() => onChange({ ...notes, pours: notes.pours.slice(0, -1) })}>少一段</button>}
      </div>
      <textarea className="cm-fn-note" placeholder="其他想寫的" aria-label="其他想寫的" maxLength={600} value={notes.note} onChange={event => onChange({ ...notes, note: event.target.value })} />
    </> : <button type="button" className="cm-fn-txt" onClick={() => { if (!notes.pours.length) onChange({ ...notes, pours: blankPours(notes.method) }); onDetail(); }}>寫細一點</button>}
  </>;
}

/** 從下面上來的白紙：往下拖或按 Esc 收起來。 */
export function NotesSheet({ title, onClose, children }: { title: string; onClose: () => void; children: (close: () => void) => ReactNode }) {
  const sheet = useRef<HTMLDivElement>(null), dismiss = useBottomSheet(sheet, true, onClose), id = useId();
  useEffect(() => {
    const el = sheet.current;
    el?.focus({ preventScroll: true });
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); dismiss(); } };
    el?.addEventListener("keydown", key);
    return () => el?.removeEventListener("keydown", key);
  }, [dismiss]);
  return <div className="cm-fn-over cm-fn-fog" onClick={event => { if (event.target === event.currentTarget) dismiss(); }}>
    <div className="cm-fn-sheet" ref={sheet} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}><h2 id={id}>{title}</h2>{children(() => dismiss())}</div>
  </div>;
}

/** 點一個詞或一行之後出現的：挑一包豆子、粗細、濾杯、沖法，或是滑一把刻度。`paper`：從白紙那張表點進來的，刻度也在白紙上。 */
export function NotesPicker({ panel, notes, onChange, last, beans, detailed, paper, onClose }: Editing & { panel: NotesPanel; last: LastCup; beans: readonly NotesBean[]; detailed: boolean; paper: boolean; onClose: () => void }) {
  if (panel.kind === "number") {
    const { key } = panel, scale = SCALE[key];
    return <Dial scale={scale} title={scale.name} start={notes[key] ?? last[key] ?? scale.first} paper={paper} onClose={onClose} onSet={value => onChange({ ...notes, [key]: value })} />;
  }
  if (panel.kind === "pour") {
    const { key, index } = panel, scale = SCALE[key], before = notes.pours.slice(0, index).reverse().find(pour => pour[key] !== null)?.[key] ?? null;
    const start = notes.pours[index]?.[key] ?? (before !== null ? before + (key === "toGrams" ? 60 : 40) : key === "toGrams" ? 60 * (index + 1) : 40 * index);
    return <Dial scale={scale} title={`第 ${index + 1} 段，${scale.name}`} start={start} paper={paper} onClose={onClose} onSet={value => onChange({ ...notes, pours: notes.pours.map((pour, at) => at === index ? { ...pour, [key]: value } : pour) })} />;
  }
  if (panel.kind === "bean") return <NotesSheet title="豆子" onClose={onClose}>{close => <>
    {beans.length > 0 && <div className="cm-fn-bags">{beans.map(bean => <button type="button" key={bean.id} aria-pressed={notes.bean?.id === bean.id} onClick={() => { onChange({ ...notes, bean: { id: bean.id, name: bean.name } }); close(); }}><BeanBag beanId={bean.id} name={bean.name} /><span>{bean.name}</span></button>)}</div>}
    <OwnWords label="自己寫豆子的名字" max={60} value={notes.bean && !notes.bean.id ? notes.bean.name : ""} onDone={name => { onChange({ ...notes, bean: { id: null, name } }); close(); }} />
    <button type="button" className="cm-fn-txt" onClick={() => { onChange({ ...notes, bean: null }); close(); }}>先不選</button>
  </>}</NotesSheet>;
  if (panel.kind === "grind") return <NotesSheet title="粗細" onClose={onClose}>{close => <>
    <div className="cm-fn-gr">{GRIND_SIZES.map((name, index) => <button type="button" key={name} aria-pressed={notes.grindSize === name} onClick={() => { onChange({ ...notes, grindSize: name }); close(); }}><Grains size={index} />{name}</button>)}</div>
    <input className="cm-fn-own" placeholder="磨豆機刻度，例如 C40 24 格" aria-label="磨豆機刻度" maxLength={40} autoComplete="off" enterKeyHint="done" value={notes.grinderSetting} onChange={event => onChange({ ...notes, grinderSetting: event.target.value })} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); close(); } }} />
    <button type="button" className="cm-fn-txt" onClick={() => { onChange({ ...notes, grindSize: null, grinderSetting: "" }); close(); }}>先不選</button>
  </>}</NotesSheet>;
  if (panel.kind === "dripper") return <NotesSheet title="濾杯" onClose={onClose}>{close => <>
    {FREE_DRIPPERS.map(name => <button type="button" className="cm-fn-ln" key={name} aria-pressed={notes.dripper === name} onClick={() => { onChange({ ...notes, dripper: name }); close(); }}><span>{name}</span></button>)}
    <OwnWords label="自己寫" max={60} value={notes.dripper && !FREE_DRIPPERS.some(name => name === notes.dripper) ? notes.dripper : ""} onDone={dripper => { onChange({ ...notes, dripper }); close(); }} />
    <button type="button" className="cm-fn-txt" onClick={() => { onChange({ ...notes, dripper: null }); close(); }}>先不選</button>
  </>}</NotesSheet>;
  return <NotesSheet title="怎麼沖" onClose={onClose}>{close => <>
    {POUR_METHODS.map(({ name, levels }) => <button type="button" className="cm-fn-way" key={name} aria-pressed={notes.method === name} onClick={() => { onChange(withMethod(notes, name, detailed)); close(); }}><PourSteps levels={levels} />{name}</button>)}
    <OwnWords label="自己寫" max={40} value={notes.method && !POUR_METHODS.some(item => item.name === notes.method) ? notes.method : ""} onDone={method => { onChange(withMethod(notes, method, detailed)); close(); }} />
    <button type="button" className="cm-fn-txt" onClick={() => { onChange(withMethod(notes, null, detailed)); close(); }}>先不選</button>
  </>}</NotesSheet>;
}

/** 自己打字的一行：按完成或點別的地方就算寫好。 */
function OwnWords({ label, max, value, onDone }: { label: string; max: number; value: string; onDone: (text: string) => void }) {
  const [text, setText] = useState(value);
  const done = () => { const next = text.trim(); if (next && next !== value) onDone(next); };
  return <input className="cm-fn-own" placeholder={label} aria-label={label} maxLength={max} autoComplete="off" enterKeyHint="done" value={text} onChange={event => setText(event.target.value)} onBlur={done} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }} />;
}

const TICK = 12, show = (value: number) => String(Number(value.toFixed(1)));
/** 大數字＋一把可以滑的刻度：停下來會卡在格子上，大數字也可以直接打。 */
function Dial({ scale, title, start, paper, onSet, onClose }: { scale: Scale; title: string; start: number; paper: boolean; onSet: (value: number | null) => void; onClose: () => void }) {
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
  return <div className={paper ? "cm-fn-dial cm-fn-fog is-paper" : "cm-fn-dial cm-fn-fog"} role="dialog" aria-modal="true" aria-labelledby={id} onKeyDown={event => { if (event.key === "Escape") onClose(); }}>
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
