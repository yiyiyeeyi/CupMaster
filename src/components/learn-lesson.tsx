"use client";
import Link from "next/link";
import { TopBar } from "./top-bar";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { markLearned } from "@/repositories/local-me-extras";
import { LEARN_TOPICS, LearnIcon, type LearnKey } from "./learn-topics";
import { flyLearnIconIn, rememberLearnIconClicks } from "./learn-icon-fly";
import "./learn-v46.css";

rememberLearnIconClicks();

/** 學手沖（原型 v46）：一篇一個概念。上面可以撥的小實驗，下面三句記住的話，最後接回「沖一杯」。 */
type Slider = { kind: "slider"; min: number; max: number; step: number; start: number; unit: string; labels: string[]; show(v: number): string; feel(v: number): [string, string]; art(v: number): ReactNode };
type Choice = { kind: "choice"; options: string[]; feel(v: number): [string, string]; art(v: number): ReactNode };
type Quiz = { kind: "quiz"; questions: [string, string[]][] };
type Lesson = { title: string; lede: string; try: Slider | Choice | Quiz; keep: [string, string, string]; act: string; href: string };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const seeded = (n: number) => { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const Drops = ({ y0, y1, every, gap = 0, count = 1 }: { y0: number; y1: number; every: number; gap?: number; count?: number }) => <>{Array.from({ length: count }, (_, i) => <circle key={i} className="dot" cx="170" cy={y0} r="1.8"><animate attributeName="cy" values={`${y0};${y1}`} dur={`${every}s`} begin={`${i * gap}s`} repeatCount="indefinite" /><animate attributeName="opacity" values="1;0" dur={`${every}s`} begin={`${i * gap}s`} repeatCount="indefinite" /></circle>)}</>;

function GrindArt({ v }: { v: number }) {
  const r = seeded(7), t = (v - 1) / 4, size = lerp(1.2, 6.5, t), n = Math.round(lerp(150, 22, t)), fine = v < 3;
  const grains = Array.from({ length: n }, (_, i) => { const x = 20 + r() * 300, y = 40 + r() * 90, s = size * (.7 + r() * .6), k = 5 + Math.floor(r() * 3); let d = ""; for (let j = 0; j < k; j++) { const a = j / k * 6.283 + r() * .6, rr = s * (.75 + r() * .4); d += `${j ? "L" : "M"}${(x + Math.cos(a) * rr).toFixed(1)} ${(y + Math.sin(a) * rr).toFixed(1)}`; } return <path key={i} className={fine ? "lf" : "l"} d={`${d}Z`} style={{ strokeWidth: fine ? .8 : 1.1 }} />; });
  return <svg className="art" viewBox="0 0 340 190" aria-hidden="true">{grains}<path className="lf" d="M150 150h40l-12 14h-16z" /><Drops y0={166} y1={188} every={lerp(2.6, .7, t)} /></svg>;
}
function TempArt({ v }: { v: number }) {
  const t = (v - 80) / 16, y = lerp(150, 40, t), n = Math.round(lerp(1, 4, t));
  return <svg className="art" viewBox="0 0 340 190" aria-hidden="true"><path className="l" d="M90 34a10 10 0 0 1 20 0v108a18 18 0 1 1-20 0z" /><path className="l" d={`M100 ${y.toFixed(1)}V152`} style={{ strokeWidth: 6, opacity: .85 }} /><circle className="dot" cx="100" cy="158" r="11" />
    {[40, 72, 104, 136].map(k => <path key={k} className="lf" d={`M114 ${k}h8`} />)}<path className="l" d="M168 130h80l-6 34h-68zM248 138c14 0 14 18-2 18" />
    {Array.from({ length: n }, (_, i) => { const x = 200 + i * 22; return <path key={i} className="l" d={`M${x} 118C${x - 8} 104 ${x + 8} 94 ${x} 80S${x + 6} 56 ${x} 44`}><animate attributeName="opacity" values={`.1;${.5 + t * .4};.1`} dur={`${3.4 - t * 1.4}s`} begin={`${i * .5}s`} repeatCount="indefinite" /></path>; })}</svg>;
}
function RatioArt({ v }: { v: number }) {
  const t = (v - 12) / 6, r = seeded(3), beans = Math.round(lerp(12, 8, t)), water = Math.round(v * 20), fill = lerp(84, 96, t);
  return <svg className="art" viewBox="0 0 340 190" aria-hidden="true"><g>{Array.from({ length: beans }, (_, i) => { const x = 48 + r() * 44, y = 128 - r() * 26; return <ellipse key={i} className="l" cx={x} cy={y} rx="5" ry="7" transform={`rotate(${r() * 90} ${x} ${y})`} style={{ strokeWidth: 1 }} />; })}</g>
    <path className="lf" d="M40 142h60" /><text x="70" y="166" textAnchor="middle">20 g 粉</text><path className="lf" d="M118 110h30M142 104l6 6-6 6" />
    <clipPath id="cm-ls-cup"><path d="M196 70h96l-8 78a14 14 0 0 1-14 12h-52a14 14 0 0 1-14-12z" /></clipPath>
    <rect className="brew" x="190" y={fill} width="110" height="90" clipPath="url(#cm-ls-cup)" style={{ opacity: lerp(.95, .35, t) }} />
    <path className="l" d="M196 70h96l-8 78a14 14 0 0 1-14 12h-52a14 14 0 0 1-14-12zM290 88c18 0 18 30-4 30" /><text x="244" y="184" textAnchor="middle">{water} g 水</text></svg>;
}
function DripArt({ v }: { v: number }) {
  const shape = ["M110 50h120l-46 76h-28z", "M106 50h128l-18 70h-92z", "M110 46h120l-8 74h-104zM118 120h104"][v], inner = ["M140 56l24 64M200 56l-24 64", "M150 120v-8M170 120v-8M190 120v-8", "M126 80c20-4 68-4 88 0"][v];
  return <svg className="art" viewBox="0 0 340 190" aria-hidden="true"><path className="l" d={shape} /><path className="lf" d={inner} /><path className="l" d="M120 182h100" /><Drops key={v} y0={v === 2 ? 124 : 130} y1={176} every={[.6, 1.1, 2.4][v]} gap={[.3, .6, 1.6][v]} count={3} /></svg>;
}

const LESSONS: Record<Exclude<LearnKey, "first">, Lesson> = {
  grind: { title: "磨多細", lede: "同一包豆子，磨粗磨細，喝起來像兩杯不一樣的咖啡。左右撥撥看。", act: "下一杯照這個改", href: "/brew/prepare",
    try: { kind: "slider", min: 1, max: 5, step: 1, start: 3, unit: "", labels: ["很細", "", "中等", "", "很粗"], show: v => ["像糖粉", "像細砂糖", "像海鹽", "像粗鹽", "像小碎石"][v - 1],
      feel: v => ([["很濃，有點苦", "水流得很慢，容易卡住"], ["濃一點，比較厚", "手沖最常用的偏細"], ["剛好，平衡", "大多數配方從這裡開始"], ["清爽，偏酸", "水一下就流完"], ["淡淡的，水水的", "比較適合法壓或冷泡"]] as [string, string][])[v - 1], art: v => <GrindArt v={v} /> },
    keep: ["太苦、太濃，下次磨粗一格。", "太酸、太淡，下次磨細一格。", "一次只改一格，才知道是哪裡變了。"] },
  temp: { title: "水溫", lede: "水越熱，萃取越快。熱一點香氣跑得出來，冷一點比較溫柔。", act: "回去沖一杯試試", href: "/brew/prepare",
    try: { kind: "slider", min: 80, max: 96, step: 1, start: 92, unit: "°C", labels: ["80", "", "", "", "88", "", "", "", "96"], show: v => `${v}`,
      feel: v => v >= 93 ? ["亮、香氣多、酸甜明顯", "淺焙的豆子適合這裡"] : v >= 88 ? ["圓潤、平衡", "中焙的豆子用這段最穩"] : v >= 84 ? ["柔和、苦味少", "深焙的豆子用低一點的水"] : ["很溫柔，但有點平", "太低可能萃不出味道"], art: v => <TempArt v={v} /> },
    keep: ["淺焙用熱一點，92–96°C。", "深焙用低一點，83–88°C。", "沒有溫度計？水滾後放 30 秒大約 93°C。"] },
  ratio: { title: "粉水比", lede: "1:15 的意思是 1 克咖啡粉配 15 克水。數字越小越濃。", act: "回去沖一杯試試", href: "/brew/prepare",
    try: { kind: "slider", min: 12, max: 18, step: .5, start: 15, unit: "", labels: ["1:12", "", "", "", "", "", "1:15", "", "", "", "", "", "1:18"], show: v => `1:${v % 1 ? v.toFixed(1) : v}`,
      feel: v => v <= 13 ? ["很濃，像小小一杯 espresso 的厚", "適合加牛奶"] : v <= 14.5 ? ["濃郁、厚實", "喜歡重口味從這裡開始"] : v <= 16 ? ["剛好，大部分人的甜蜜點", "先從 1:15 開始就不會錯"] : ["清淡、好入口", "像茶一樣，適合花香的豆子"], art: v => <RatioArt v={v} /> },
    keep: ["20 g 粉配 300 g 水，就是 1:15。", "覺得太淡，水少一點；太濃，水多一點。", "改粉水比之前，先確定磨粗細沒問題。"] },
  drip: { title: "濾杯差在哪", lede: "形狀不一樣，水流出去的速度就不一樣。速度決定了味道的輪廓。", act: "看看經典配方", href: "/discover",
    try: { kind: "choice", options: ["錐形", "平底", "浸泡式"], feel: v => ([["乾淨、明亮，層次清楚", "V60、Origami。水流快，手法影響大"], ["穩定、甜感厚", "Kalita、蛋糕杯。水流慢一點，不太挑手法"], ["飽滿、好上手", "聰明濾杯。泡好再放，幾乎不會失敗"]] as [string, string][])[v], art: v => <DripArt v={v} /> },
    keep: ["剛開始，浸泡式最不容易失敗。", "想玩手法、喝出層次，用錐形。", "換濾杯時，配方也要跟著換。"] },
  taste: { title: "喝不出來？", lede: "不用會形容風味。先問自己三個問題，答案就夠了。", act: "沖一杯，用這三題記下來", href: "/brew/prepare",
    try: { kind: "quiz", questions: [["酸不酸？", ["不太酸", "有一點", "很酸"]], ["甜不甜？", ["不甜", "微甜", "很甜"]], ["喜歡嗎？", ["普通", "不錯", "還想再喝"]]] },
    keep: ["喝之前先聞，喝的時候在嘴裡停一下。", "涼一點再喝一口，味道會不一樣。", "不知道怎麼說，就說喜不喜歡。"] },
};

const Underline = () => <svg viewBox="0 0 80 6" preserveAspectRatio="none" aria-hidden="true"><path d="M2 4C20 2.4 50 2.2 78 3.4" /></svg>;
function Feel({ text }: { text: [string, string] | null }) { return <p className="cm-ls-feel" aria-live="polite">{text ? <>{text[0]}<small>{text[1]}</small></> : " "}</p>; }

function SliderTry({ t }: { t: Slider }) {
  const [v, setV] = useState(t.start), pct = (v - t.min) / (t.max - t.min) * 100;
  return <>
    <div className="cm-ls-tk"><span>try it</span><small>左右撥</small></div>{t.art(v)}
    <div className="cm-ls-val"><b>{t.show(v)}</b><i>{t.unit}</i></div><Feel text={t.feel(v)} />
    <div className="cm-ls-rail">{t.labels.map((label, k) => { const x = k / (t.labels.length - 1) * 100; return <span key={k}><i style={{ left: `${x}%` }} />{label && <span className="lb" style={{ left: `${x}%` }}>{label}</span>}</span>; })}
      <em style={{ left: `${pct}%` }} aria-hidden="true" />
      <input type="range" min={t.min} max={t.max} step={t.step} value={v} aria-valuetext={`${t.show(v)}${t.unit}`} aria-label="撥撥看" onChange={event => { setV(Number(event.target.value)); }} />
    </div>
  </>;
}
function ChoiceTry({ t }: { t: Choice }) {
  const [v, setV] = useState(0);
  return <><div className="cm-ls-tk"><span>try it</span><small>點點看</small></div>
    <div className="cm-ls-seg" role="group" aria-label="濾杯形狀">{t.options.map((option, k) => <button key={option} type="button" aria-pressed={k === v} onClick={() => setV(k)}>{option}<Underline /></button>)}</div>
    {t.art(v)}<Feel text={t.feel(v)} /></>;
}
function QuizTry({ t }: { t: Quiz }) {
  const [answers, setAnswers] = useState<(number | null)[]>(t.questions.map(() => null));
  const done = answers.every(a => a !== null);
  return <><div className="cm-ls-tk"><span>try it</span><small>想想剛剛那一杯</small></div>
    {t.questions.map(([question, options], qi) => <div key={question} role="group" aria-label={question}><p className="cm-ls-q">{question}</p>
      <div className="cm-ls-seg">{options.map((option, oi) => <button key={option} type="button" aria-pressed={answers[qi] === oi} onClick={() => setAnswers(prev => prev.map((a, k) => k === qi ? oi : a))}>{option}<Underline /></button>)}</div></div>)}
    <Feel text={done ? [`「${t.questions.map(([, o], k) => o[answers[k] ?? 0]).join("，")}。」`, "這樣就是一句完整的品飲紀錄了"] : null} /></>;
}

const STEPS: { note: string; title: string; text: string; art: string }[] = [
  { note: "93°C", title: "燒水", text: "水滾了放一下下就好。順便把杯子和濾杯用熱水燙一遍。", art: "M26 40h56v40a8 8 0 0 1-8 8H34a8 8 0 0 1-8-8zM82 50c14 0 18-14 30-18M40 40c0-8 6-12 14-12s14 4 14 12M46 22c-4-6 4-8 0-14M58 22c-4-6 4-8 0-14" },
  { note: "20 g", title: "磨豆", text: "20 克豆子，磨成像海鹽那樣的粗細。聞一下，這是第一個香味。", art: "M38 34h44l-6 52H44zM44 34V24h32v10M60 14v10M60 14h18M48 56h24" },
  { note: "rinse", title: "放好濾紙", text: "濾紙摺好放進濾杯，先用熱水沖濕，把紙味沖掉，倒掉那些水。", art: "M28 30h64l-24 40h-16zM34 30l26 40M86 30l-26 40M40 84h40M60 70v8M96 14c-6 6-14 10-22 12M96 14l-4 8" },
  { note: "bloom", title: "先倒一點，等它", text: "倒大約 40 克水，讓粉全部濕透，會慢慢鼓起來。等 30 秒。", art: "M28 40h64l-24 40h-16zM36 40c8-8 40-8 48 0M44 36c4-4 8-4 12 0M60 34c4-4 8-4 12 0M86 12c8 0 14 6 14 14M88 26c-2 4-4 8-4 12" },
  { note: "enjoy", title: "慢慢倒完，喝", text: "分兩三次倒到 300 克，大約三分鐘滴完。沖好了，先聞，再喝。", art: "M30 46h52v26a14 14 0 0 1-14 14H44a14 14 0 0 1-14-14zM82 54c12 0 12 18-2 18M44 38c-4-6 4-8 0-14M56 38c-4-6 4-8 0-14M68 38c-4-6 4-8 0-14M22 90h68" },
];
function FirstBrew() {
  const [page, setPage] = useState(0), scroller = useRef<HTMLDivElement>(null);
  const go = (k: number) => scroller.current?.scrollTo({ left: k * scroller.current.offsetWidth, behavior: "smooth" });
  return <main className="cm-ls cm-ls-first">
    <TopBar back={{ href: "/discover", label: "回探索" }}><span className="cm-ls-kick">第一次手沖 · {page + 1}/{STEPS.length}</span></TopBar>
    <div className="cm-ls-pages" ref={scroller} onScroll={event => { const el = event.currentTarget, k = Math.round(el.scrollLeft / el.offsetWidth); if (k !== page) setPage(k); }}>
      {STEPS.map((step, k) => <section key={step.title} className="cm-ls-pg" aria-label={`第 ${k + 1} 步`}>
        <button type="button" className="cm-ls-ph" onClick={() => k < STEPS.length - 1 && go(k + 1)} aria-label={k < STEPS.length - 1 ? "下一步" : step.title}><svg viewBox="0 0 120 100" aria-hidden="true"><path d={step.art} /></svg><span>{step.note}</span></button>
        <p className="cm-ls-no">0{k + 1}</p><h2>{step.title}</h2><p className="cm-ls-p">{step.text}</p>
        {k === STEPS.length - 1 && <Link className="cm-ls-act" href="/brew/prepare">用最簡單的配方，沖第一杯</Link>}
      </section>)}
    </div>
    <div className="cm-ls-dots" aria-hidden="true">{STEPS.map((step, k) => <i key={step.title} className={k === page ? "on" : ""} />)}</div>
  </main>;
}

export function LearnLesson({ topic }: { topic: LearnKey }) {
  useEffect(() => { markLearned(topic); }, [topic]);
  useLayoutEffect(() => { flyLearnIconIn(document.querySelector(".cm-ls-hd .cm-learn-ic"), `/learn/${topic}`); }, [topic]);
  if (topic === "first") return <FirstBrew />;
  const lesson = LESSONS[topic], order = LEARN_TOPICS.findIndex(item => item.key === topic), next = LEARN_TOPICS[(order + 1) % LEARN_TOPICS.length];
  return <main className="cm-ls">
    <TopBar back={{ href: "/discover", label: "回探索" }} title={lesson.title}><span className="cm-ls-kick">學手沖 · 0{order + 1}/0{LEARN_TOPICS.length}</span></TopBar>
    <div className="cm-ls-hd"><h1>{lesson.title}</h1><LearnIcon name={topic} /></div>
    <p className="cm-ls-lede">{lesson.lede}</p>
    <section className="cm-ls-try" aria-label="小實驗">{lesson.try.kind === "slider" ? <SliderTry t={lesson.try} /> : lesson.try.kind === "choice" ? <ChoiceTry t={lesson.try} /> : <QuizTry t={lesson.try} />}</section>
    <section className="cm-ls-keep" aria-labelledby="cm-ls-keep"><h2 id="cm-ls-keep">記住三件事</h2>{lesson.keep.map((line, k) => <p key={line}><b>{k + 1}</b><span>{line}</span></p>)}</section>
    <Link className="cm-ls-act" href={lesson.href}>{lesson.act}</Link>
    <Link className="cm-ls-nx" href={`/learn/${next.key}`}><span><small>下一篇</small><b>{next.title}</b></span><LearnIcon name={next.key} /></Link>
  </main>;
}
