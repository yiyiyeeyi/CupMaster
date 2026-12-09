"use client";
import { useState, type PointerEvent as ReactPointerEvent } from "react";
import { CUPPING_ATTRIBUTES, CUPPING_PHASES, GUIDE_STEPS, roundFilled, type CuppingAttribute, type CuppingPhase, type CuppingRound, type CuppingSheet, type GuidedTasting } from "@/domain/cup-tasting";

const Arrow = () => <svg className="cm-tm-arw" viewBox="0 0 64 24" aria-hidden="true"><path className="d1" d="M2 13c14-1.6 32-2 58-1" /><path className="d2" d="M50 4c4 3.4 7.4 6 10 8-3 2.2-6.4 5-10 8" /></svg>;
const Under = () => <svg className="cm-tm-ul" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><path d="M2 5C30 2 70 8 98 3" /></svg>;

/** 選擇怎麼記（原型 end.html #vPick）：大大的「開始」是慢慢品，下面兩個是只記一句、分次記。 */
export function TastingPick({ onPick }: { onPick: (mode: "guide" | "line" | "sheet") => void }) {
  return <div className="cm-tm-pick">
    <h1 id="cm-taste-h" className="cm-tm-line">沖好了。<br />坐下來，慢慢喝。</h1>
    <button type="button" className="cm-tm-go" onClick={() => onPick("guide")}><Arrow /><span>開始</span></button>
    <p className="cm-tm-alt">或者
      <button type="button" onClick={() => onPick("line")}>只記一句<Under /></button>
      <span aria-hidden="true">・</span>
      <button type="button" onClick={() => onPick("sheet")}>分次記<Under /></button>
    </p>
  </div>;
}


/** 杯子上的白色筆畫（2026-12-07 定案：不畫人，只在自己那杯上畫）。聞＝呼吸的圈和熱氣、喝＝漣漪、留下＝一條線慢慢飄走、喜歡＝筆圈住這杯。 */
function CupPen({ step }: { step: string }) {
  return <svg className="cm-tm-pen" data-step={step} viewBox="0 0 390 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    {step === "smell" && <><circle className="breath" cx="195" cy="200" r="92" /><path className="wisp" d="M175 150c-10-18 8-30-2-50s6-30 0-46" /><path className="wisp w2" d="M205 152c-8-16 10-28 0-48s8-28 2-44" /><path className="wisp w3" d="M232 156c-6-14 8-24 0-40" /></>}
    {step === "sip" && <><circle className="rip" cx="195" cy="200" r="30" /><circle className="rip r2" cx="195" cy="200" r="30" /><circle className="rip r3" cx="195" cy="200" r="30" /></>}
    {step === "after" && <path className="drift" d="M196 206c30-10 54 6 82-6s44-36 74-34 30 22 44 16" />}
    {step === "like" && <path className="ring" d="M120 190c-4-58 60-92 112-82 52 10 82 56 70 104-12 50-74 74-126 62-40-9-62-40-58-78 3-30 26-52 58-62" />}
  </svg>;
}

const emptyGuide = (): GuidedTasting => ({ smell: { words: [] }, sip: { words: [] }, after: { words: [] }, like: { words: [] } });

/** 慢慢品（原型 end.html #vGuide）：聞、喝、留下、喜不喜歡。點畫面任何地方就下一步。 */
export function TastingGuide({ initial, saving, onBack, onDone }: { initial?: GuidedTasting; saving: boolean; onBack: () => void; onDone: (guided: GuidedTasting) => void }) {
  const [picked, setPicked] = useState<GuidedTasting>(initial ?? emptyGuide()), [index, setIndex] = useState(0);
  const step = GUIDE_STEPS[index], key = step.key, current = picked[key];
  const go = (delta: number) => { const next = index + delta; if (next < 0) onBack(); else if (next >= GUIDE_STEPS.length) onDone(picked); else setIndex(next); };
  const toggle = (word: string) => setPicked(state => {
    const words: string[] = state[key].words, has = words.includes(word);
    const nextWords = key === "like" ? (has ? [] : [word]) : has ? words.filter(item => item !== word) : [...words, word];
    return { ...state, [key]: { ...state[key], words: nextWords } };
  });
  return <div className="cm-tm-guide" onClick={event => { if (!(event.target instanceof Element) || event.target.closest("button, input")) return; go(1); }}>
    <CupPen step={key} key={`pen-${key}`} />
    <p className="cm-tm-cnt" aria-live="polite">{index + 1} / {GUIDE_STEPS.length}</p>
    <div className="cm-tm-gbody" key={key}>
      <p className="cm-tm-lab">{step.label}</p>
      <h1 id="cm-taste-h" className="cm-tm-line">{step.line.map((part, at) => <span key={part}>{part}{at < step.line.length - 1 && <br />}</span>)}</h1>
      <div className="cm-tm-wd" role="group" aria-label={step.label}>{step.words.map((word, at) => <span key={word}><button type="button" aria-pressed={(current.words as readonly string[]).includes(word)} onClick={() => toggle(word)}>{word}</button>{at < step.words.length - 1 && <span className="sl" aria-hidden="true">/</span>}</span>)}</div>
      <label className="cm-tm-note"><span className="cm-taste-sr">寫一句</span><input placeholder="想寫就寫一句…" maxLength={200} value={current.note ?? ""} enterKeyHint="done" onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} onChange={event => { const note = event.target.value; setPicked(state => ({ ...state, [key]: { ...state[key], note } })); }} /></label>
    </div>
    {index === 0 && <p className="cm-tm-down">手機放桌上就好，好了點一下畫面</p>}
    <div className="cm-tm-ctl"><button type="button" onClick={() => go(-1)}>{index ? "‹ 上一步" : "‹ 回開頭"}</button><button type="button" disabled={saving} onClick={() => go(1)}><b>{index === 0 ? "點畫面任何地方，下一步 ›" : index === GUIDE_STEPS.length - 1 ? (saving ? "存起來…" : "完成 ›") : "下一步 ›"}</b></button></div>
  </div>;
}

type Draft = Omit<CuppingRound, "phase" | "at"> & { at?: string };
const PLACE: Record<CuppingPhase, string> = { hot: "剛沖好的時候…", warm: "溫了之後…", cool: "涼了之後…" };
const hhmm = (iso: string | undefined) => iso ? new Date(iso).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false }) : "";

function Scale({ min, max, major, value, label, onPick }: { min: number; max: number; major: number[]; value: number | undefined; label: string; onPick: (value: number | undefined) => void }) {
  const ticks = Array.from({ length: max - min + 1 }, (_, at) => min + at);
  /* 手指在刻度上拖，數字跟著走（原型 end.html）。點一下同一格可以取消。 */
  const at = (event: ReactPointerEvent<HTMLDivElement>) => { const box = event.currentTarget.getBoundingClientRect(); return Math.min(max, Math.max(min, min + Math.floor((event.clientX - box.left) / box.width * ticks.length))); };
  return <div className="cm-tm-sc" role="radiogroup" aria-label={label}
    onPointerDown={event => { if (event.pointerType === "mouse") return; event.currentTarget.setPointerCapture(event.pointerId); }}
    onPointerMove={event => { if (event.pointerType === "mouse" || !event.currentTarget.hasPointerCapture(event.pointerId)) return; const n = at(event); if (n !== value) onPick(n); }}>
    {ticks.map(n => <button type="button" role="radio" key={n} aria-checked={value === n} aria-label={`${label} ${n}`} className={major.includes(n) ? "mj" : undefined} onClick={() => onPick(value === n ? undefined : n)}><i /></button>)}</div>;
}
const Nums = ({ min, max, major }: { min: number; max: number; major: number[] }) => <div className="cm-tm-attr is-nums" aria-hidden="true"><span /><div className="cm-tm-nr">{Array.from({ length: max - min + 1 }, (_, at) => min + at).map(n => <span key={n}>{major.includes(n) ? n : ""}</span>)}</div><span /></div>;

/** 分次記（原型 end.html #vSheet，SCA CVA）：熱、溫、涼各一輪；想填哪個就點哪個。 */
export function TastingSheet({ initial, saving, onBack, onDone }: { initial?: CuppingSheet; saving: boolean; onBack: () => void; onDone: (sheet: CuppingSheet) => void }) {
  const [rounds, setRounds] = useState<Record<CuppingPhase, Draft>>(() => {
    const start: Record<CuppingPhase, Draft> = { hot: { intensity: {} }, warm: { intensity: {} }, cool: { intensity: {} } };
    for (const round of initial?.rounds ?? []) start[round.phase] = { intensity: { ...round.intensity }, liking: round.liking, note: round.note, at: round.at };
    return start;
  });
  const [phase, setPhase] = useState<CuppingPhase>("hot"), r = rounds[phase];
  const edit = (patch: Partial<Draft>) => setRounds(state => ({ ...state, [phase]: { ...state[phase], ...patch, at: state[phase].at ?? new Date().toISOString() } }));
  const setScore = (attr: CuppingAttribute, value: number | undefined) => edit({ intensity: { ...r.intensity, [attr]: value } });
  const filled = CUPPING_PHASES.filter(({ key }) => roundFilled(rounds[key]));
  const done = () => onDone({ rounds: CUPPING_PHASES.flatMap(({ key }) => { const round = rounds[key]; return roundFilled(round) ? [{ phase: key, at: round.at ?? new Date().toISOString(), intensity: Object.fromEntries(Object.entries(round.intensity).filter(([, value]) => value !== undefined)), liking: round.liking, note: round.note?.trim() || undefined }] : []; }) });
  return <div className="cm-tm-sheet">
    <div className="cm-tm-sbody">
      <div className="cm-tm-rounds" role="tablist" aria-label="哪一輪">{CUPPING_PHASES.map(({ key, label }) => <button type="button" role="tab" key={key} aria-selected={phase === key} onClick={() => setPhase(key)}>{label}<small>{hhmm(rounds[key].at) || "—"}{key !== phase && roundFilled(rounds[key]) ? " · 已記" : ""}</small></button>)}</div>
      <h1 id="cm-taste-h" className="cm-taste-sr">分次記</h1>
      <p className="cm-tm-hint">想填哪個就點哪個，不用全填。</p>
      <p className="cm-tm-meta">強度　點一下刻度</p>
      <Nums min={0} max={15} major={[0, 5, 10, 15]} />
      {CUPPING_ATTRIBUTES.map(attr => <div className="cm-tm-attr" key={attr.key}><span className="n">{attr.label}<small>{attr.en}</small></span><Scale min={0} max={15} major={[0, 5, 10, 15]} value={r.intensity[attr.key]} label={attr.label} onPick={value => setScore(attr.key, value)} /><span className="vv">{r.intensity[attr.key] ?? ""}</span></div>)}
      <p className="cm-tm-meta">喜歡程度　1 不喜歡 · 9 非常喜歡</p>
      <Nums min={1} max={9} major={[1, 5, 9]} />
      <div className="cm-tm-attr"><span className="n">整體<small>Liking</small></span><Scale min={1} max={9} major={[1, 5, 9]} value={r.liking} label="整體喜歡程度" onPick={liking => edit({ liking })} /><span className="vv">{r.liking ?? ""}</span></div>
      <label className="cm-tm-note"><span className="cm-taste-sr">這一輪的筆記</span><input placeholder={PLACE[phase]} maxLength={200} value={r.note ?? ""} onChange={event => edit({ note: event.target.value })} /></label>
      {filled.length > 1 && <CuppingChange rounds={rounds} phases={filled.map(item => item.key)} />}
    </div>
    <div className="cm-tm-ctl"><button type="button" onClick={onBack}>‹ 回開頭</button><button type="button" disabled={saving} onClick={done}><b>{saving ? "存起來…" : "收起來 →"}</b></button></div>
  </div>;
}

/** 怎麼變（強度）：記了兩輪以上才出現。 */
export function CuppingChange({ rounds, phases }: { rounds: Record<CuppingPhase, Pick<CuppingRound, "intensity">> | Partial<Record<CuppingPhase, Pick<CuppingRound, "intensity">>>; phases: CuppingPhase[] }) {
  const label = (phase: CuppingPhase) => CUPPING_PHASES.find(item => item.key === phase)?.label;
  return <div className="cm-tm-chg"><p className="cm-tm-meta">怎麼變（強度）</p>
    <table><thead><tr><th scope="col"><span className="cm-taste-sr">項目</span></th>{phases.map(phase => <th scope="col" key={phase}>{label(phase)}</th>)}</tr></thead>
      <tbody>{CUPPING_ATTRIBUTES.map(attr => <tr key={attr.key}><th scope="row">{attr.label}</th>{phases.map(phase => { const value = rounds[phase]?.intensity[attr.key]; return <td key={phase}>{value === undefined ? "" : <span className="bar" style={{ width: `${value / 15 * 100}%` }} title={String(value)} />}</td>; })}</tr>)}</tbody></table></div>;
}
