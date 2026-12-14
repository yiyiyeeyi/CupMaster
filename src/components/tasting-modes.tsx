"use client";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { CUPPING_ATTRIBUTES, CUPPING_PHASES, GUIDE_STEPS, GUIDE_WAIT_SECONDS, roundFilled, type CuppingAttribute, type CuppingPhase, type CuppingRound, type CuppingSheet, type GuidedTasting } from "@/domain/cup-tasting";

const Arrow = () => <svg className="cm-tm-arw" viewBox="0 0 64 24" aria-hidden="true"><path className="d1" d="M2 13c14-1.6 32-2 58-1" /><path className="d2" d="M50 4c4 3.4 7.4 6 10 8-3 2.2-6.4 5-10 8" /></svg>;
type GuideKey = "smell" | "sip" | "after" | "cool" | "like";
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


/** 沒開鏡頭時的插圖：左邊杯子、右邊分享壺，剪紙咖啡（原型 end.html .still / live.js .cup0）。 */
export function CupAndServer({ className, ids = "cs", svgRef }: { className?: string; ids?: string; svgRef?: (el: SVGSVGElement | null) => void }) {
  const drop = "M0 -1.6c1.2 1.7 1.8 2.7 1.8 3.5a1.8 1.8 0 0 1-3.6 0c0-.8.6-1.8 1.8-3.5z";
  return <svg ref={svgRef} className={`cm-cs ${className ?? ""}`} viewBox="0 0 210 118" aria-hidden="true">
    <defs>
      <pattern id={`${ids}Gr`} width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#5a3a26" /><circle cx="1" cy="1" r=".6" fill="#7a5238" /><circle cx="3" cy="2.9" r=".5" fill="#7a5238" /></pattern>
      <filter id={`${ids}Rg`} x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves={2} seed={7} /><feDisplacementMap in="SourceGraphic" scale={2.4} /></filter>
      <clipPath id={`${ids}Sv`}><path d="M134 24L134 34C120 44 112 60 113 78C114 96 122 108 134 108L174 108C186 108 194 96 195 78C196 60 188 44 174 34L174 24Z" /></clipPath>
      <clipPath id={`${ids}Cp`}><path d="M26 62C24 84 26 100 32 106C44 110 60 110 72 106C78 100 80 84 78 62Z" /></clipPath>
    </defs>
    <g clipPath={`url(#${ids}Cp)`}><g className="cfl"><rect fill={`url(#${ids}Gr)`} filter={`url(#${ids}Rg)`} x="14" y="74" width="68" height="44" /><path className="k" d="M27 74C44 73 60 75 79 73.6" /></g></g>
    <path className="l" d="M22 60C44 58 60 58 82 60M26 62C24 84 26 100 32 106C44 110 60 110 72 106C78 100 80 84 78 62M79 72C93 72 95 92 76 96M14 112C44 115 64 115 92 112" />
    <g className="dr">{[0, 1, 2, 3].map(i => <path key={i} d={drop} />)}</g>
    <g className="tilt"><g clipPath={`url(#${ids}Sv)`}><g className="sfl"><rect fill={`url(#${ids}Gr)`} filter={`url(#${ids}Rg)`} x="90" y="62" width="130" height="80" /><path className="k" d="M103 62C130 60.4 168 63.4 205 61.6" /></g></g>
      <path className="l" d="M134 24L134 34C120 44 112 60 113 78C114 96 122 108 134 108L174 108C186 108 194 96 195 78C196 60 188 44 174 34L174 24M128 22C140 20 168 20 180 22M128 22C124.6 21.2 121.6 19.4 119.4 16.4M174 29C199 27 208 50 193.6 65" /></g>
  </svg>;
}

/** 倒咖啡／喝一口的動畫：from → to（s＝壺液面、c＝杯子液面往下幾格）。回傳動畫，讓呼叫的人可以取消。 */
export function pourCup(svg: SVGSVGElement, from: { s: number; c: number }, to: { s: number; c: number }): Animation[] {
  const tilt = svg.querySelector<SVGGElement>(".tilt"), sfl = svg.querySelector<SVGGElement>(".sfl"), cfl = svg.querySelector<SVGGElement>(".cfl"), drops = [...svg.querySelectorAll<SVGPathElement>(".dr path")];
  if (!tilt || !sfl || !cfl) return [];
  const E = "cubic-bezier(.45,0,.3,1)", anims: Animation[] = [];
  if (to.s > from.s) {
    sfl.style.transform = ""; cfl.style.transform = "";
    anims.push(tilt.animate([{ transform: "rotate(0)", offset: 0 }, { transform: "rotate(0)", offset: .06 }, { transform: "rotate(-30deg)", offset: .28 }, { transform: "rotate(-30deg)", offset: .72 }, { transform: "rotate(0)", offset: .94 }, { transform: "rotate(0)", offset: 1 }], { duration: 3100, easing: E }));
    anims.push(sfl.animate([{ transform: `rotate(0) translateY(${from.s}px)`, offset: 0 }, { transform: `rotate(0) translateY(${from.s}px)`, offset: .06 }, { transform: `rotate(30deg) translateY(${from.s + 2}px)`, offset: .28 }, { transform: `rotate(30deg) translateY(${to.s - 2}px)`, offset: .72 }, { transform: `rotate(0) translateY(${to.s}px)`, offset: .94 }, { transform: `rotate(0) translateY(${to.s}px)`, offset: 1 }], { duration: 3100, easing: E, fill: "forwards" }));
    anims.push(cfl.animate([{ transform: `translateY(${from.c}px)` }, { transform: `translateY(${to.c}px)` }], { duration: 1700, delay: 950, easing: "cubic-bezier(.3,0,.4,1)", fill: "both" }));
    drops.forEach((drop, at) => anims.push(drop.animate([{ opacity: 0, transform: "translate(74px,31px)" }, { opacity: 1, offset: .15 }, { opacity: 1, transform: "translate(58px,86px)" }], { duration: 300, delay: 850 + at * 75, iterations: 4, easing: "cubic-bezier(.5,0,.9,.6)" })));
  } else {
    sfl.style.transform = `translateY(${to.s}px)`;
    anims.push(cfl.animate([{ transform: `translateY(${from.c}px)` }, { transform: `translateY(${to.c}px)` }], { duration: 1600, delay: 300, easing: "cubic-bezier(.4,0,.2,1)", fill: "both" }));
  }
  return anims;
}

/** 壺和杯子跟著慢慢品走（原型 end.html lvSet）：進來先倒第一杯，喝兩口杯子變淺，涼了再倒第二杯，壺越來越少。s＝壺液面往下幾格、c＝杯子液面往下幾格。 */
const LEVELS: Record<string, { s: number; c: number }> = { smell: { s: 18, c: 0 }, sip: { s: 18, c: 9 }, after: { s: 18, c: 15 }, wait: { s: 18, c: 15 }, cool: { s: 34, c: 0 }, like: { s: 34, c: 0 } };
function useCupLevels(svg: SVGSVGElement | null, key: string) {
  const now = useRef<{ s: number; c: number } | null>(null);
  useEffect(() => {
    if (!svg) return;
    const tilt = svg.querySelector<SVGGElement>(".tilt"), sfl = svg.querySelector<SVGGElement>(".sfl"), cfl = svg.querySelector<SVGGElement>(".cfl");
    if (!tilt || !sfl || !cfl) return;
    const from = now.current ?? { s: 0, c: 40 }, to = LEVELS[key];
    now.current = to;
    const set = () => { sfl.style.transform = `translateY(${to.s}px)`; cfl.style.transform = `translateY(${to.c}px)`; };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || (to.s === from.s && to.c === from.c)) { set(); return; }
    const anims = pourCup(svg, from, to);
    const done = setTimeout(set, 3200);
    return () => { clearTimeout(done); anims.forEach(anim => anim.cancel()); set(); };
  }, [svg, key]);
}

const emptyGuide = (): GuidedTasting => ({ smell: { words: [] }, sip: { words: [] }, after: { words: [] }, cool: { words: [] }, like: { words: [] } });
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const BackIcon = () => <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4.5 6.5 10l5.5 5.5" /></svg>;

/**
 * 慢慢品（原型 end.html #vGuide，2026-12-14）：聞 → 第一口 → 留下 → 等 → 涼了 → 這一杯。
 * 每一步一句話、一個二選一，點了就自己慢慢換下一步；「等」是真的倒數五分鐘，也可以「現在就喝」。
 * paper：沒開鏡頭，白底，上面是杯子和分享壺，跟著步驟倒咖啡。
 */
export function TastingGuide({ initial, saving, paper = false, onBack, onDone }: { initial?: GuidedTasting; saving: boolean; paper?: boolean; onBack: () => void; onDone: (guided: GuidedTasting) => void }) {
  const [picked, setPicked] = useState<GuidedTasting>(() => ({ ...emptyGuide(), ...initial })), [index, setIndex] = useState(0);
  const [left, setLeft] = useState(GUIDE_WAIT_SECONDS), [svg, setSvg] = useState<SVGSVGElement | null>(null);
  const step = GUIDE_STEPS[index], key = step.key, last = index === GUIDE_STEPS.length - 1;
  useCupLevels(paper ? svg : null, key);
  const go = useCallback((delta: number) => { const next = index + delta; if (next < 0) onBack(); else if (next >= GUIDE_STEPS.length) onDone(picked); else setIndex(next); }, [index, onBack, onDone, picked]);
  useEffect(() => {
    if (key !== "wait" || left <= 0) return;
    const timer = setInterval(() => setLeft(value => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [key, left]);
  const auto = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (auto.current) clearTimeout(auto.current); }, [index]);
  const current = key === "wait" ? null : picked[key as GuideKey];
  const pick = (word: string) => {
    if (key === "wait") return;
    const was = current?.words[0] === word;
    setPicked(state => ({ ...state, [key]: { ...(state[key as GuideKey] ?? { words: [] }), words: was ? [] : [word] } }));
    if (auto.current) clearTimeout(auto.current);
    if (!was && !last) auto.current = setTimeout(() => setIndex(at => at + 1), 900);
  };
  const next = key === "wait" ? (left > 0 ? "現在就喝" : "涼了，喝一口") : last ? (saving ? "存起來…" : "完成") : "下一步";
  return <div className={`cm-tm-guide${paper ? " is-paper" : ""}`} onClick={event => { if (!(event.target instanceof Element) || event.target.closest("button, input")) return; go(1); }}>
    {paper && <div className="cm-tm-art"><CupAndServer ids="tg" className="is-live" svgRef={setSvg} /></div>}
    <p className="cm-tm-cnt" aria-live="polite">{index + 1} / {GUIDE_STEPS.length}</p>
    <div className="cm-tm-gbody" key={key}>
      <p className="cm-tm-lab">{step.label}</p>
      <h1 id="cm-taste-h" className="cm-tm-line">{step.line.map((part, at) => <span key={part}>{part}{at < step.line.length - 1 && <br />}</span>)}</h1>
      <div className="cm-tm-wd" role="group" aria-label={step.label}>
        {key === "wait" ? <span className="cm-tm-wt" role="timer">{left > 0 ? `再等 ${mmss(left)}` : "可以喝了"}</span>
          : step.words.map((word, at) => <span key={word}><button type="button" aria-pressed={current?.words[0] === word} onClick={() => pick(word)}>{word}</button>{at < step.words.length - 1 && <span className="sl">還是</span>}</span>)}
      </div>
      {last && <label className="cm-tm-note"><span className="cm-taste-sr">寫一句</span><input placeholder="想寫就寫一句…" maxLength={200} value={picked.like.note ?? ""} enterKeyHint="done" onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} onChange={event => { const note = event.target.value; setPicked(state => ({ ...state, like: { ...state.like, note } })); }} /></label>}
    </div>
    <div className="cm-tm-ctl"><button type="button" className="cm-tm-back" aria-label={index ? "上一步" : "回開頭"} onClick={() => go(-1)}><BackIcon /></button><button type="button" className="cm-tm-next" disabled={saving} onClick={() => go(1)}>{next}</button></div>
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
