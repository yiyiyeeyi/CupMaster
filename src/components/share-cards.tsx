"use client";

import qrcode from "qrcode-generator";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { BeanBag } from "./bean-bag";
import "./share-cards.css";

/** 一張分享卡上寫的東西，全部取自這一杯的紀錄；沒有的就不寫。 */
export interface ShareCupData {
  title: string;
  bean: string | null;
  beanId: string | null;
  feel: string;
  completedAt: Date;
  dose: number;
  water: number;
  temp: number | null;
  grind: string | null;
  seconds: number | null;
  pours: { start: number; grams: number }[];
  photo: string;
  url: string;
}

const clock = (value: number) => `${Math.floor(value / 60)}:${String(Math.round(value % 60)).padStart(2, "0")}`;
const g = (value: number) => `${Number.isInteger(value) ? value : value.toFixed(1)} g`;
const md = (date: Date) => `${date.getMonth() + 1}.${String(date.getDate()).padStart(2, "0")}`;
const Pen = ({ d = "M2 5 C 30 2, 70 8, 98 3", delay = 1 }: { d?: string; delay?: number }) => <svg className="cm-sc-pen" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><path className="cm-sc-draw" style={{ ["--l" as string]: 110, ["--d" as string]: `${delay}s` }} d={d} /></svg>;

function QrPath({ url }: { url: string }) {
  const { n, d } = useMemo(() => {
    const code = qrcode(0, "L"); code.addData(url); code.make();
    const size = code.getModuleCount(); let path = "";
    for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) if (code.isDark(row, col)) path += `M${col} ${row}h1v1h-1z`;
    return { n: size, d: path };
  }, [url]);
  return <svg viewBox={`-1 -1 ${n + 2} ${n + 2}`} shapeRendering="crispEdges" aria-hidden="true"><path d={d} fill="currentColor" /></svg>;
}

/** 原型 end.html 的分享樣子。影片和每段畫面要等鏡頭留下這杯的影像，現在先用同一張照片。 */
function cardText(data: ShareCupData) {
  const ratio = data.dose ? `1:${Number((data.water / data.dose).toFixed(1))}` : null;
  const recipeLine = [g(data.dose), g(data.water)].join(" / ") + [ratio, data.temp !== null ? `${data.temp}°C` : null].filter(Boolean).map(item => ` · ${item}`).join("");
  const second = [data.grind, data.seconds !== null ? clock(data.seconds) : null].filter(Boolean).join(" · ");
  const pourLine = data.pours.map(pour => Math.round(pour.grams)).join(" · ");
  const feelBreak = data.feel.replace(/，(?=[^，]*$)/, "，\n");
  return { ratio, recipeLine, second, pourLine, feelBreak };
}
function Pours({ data, active = data.pours.length - 1 }: { data: ShareCupData; active?: number }) {
  return <div className="cm-sc-pours" style={{ gridTemplateColumns: `repeat(${Math.max(data.pours.length, 3)}, 1fr)` }}>{data.pours.map((pour, index) => <div key={index} className={index <= active ? "on" : ""}><b>{Math.round(pour.grams)}</b>{clock(pour.start)}</div>)}</div>;
}
function Params({ data }: { data: ShareCupData }) {
  const { ratio } = cardText(data);
  return <div className="cm-sc-params"><div>粉<b>{g(data.dose)}</b></div><div>水<b>{g(data.water)}</b></div>{ratio && <div>粉水比<b>{ratio}</b></div>}{data.temp !== null && <div>水溫<b>{data.temp}°C</b></div>}{data.grind && <div>研磨<b>{data.grind}</b></div>}{data.seconds !== null && <div>時間<b>{clock(data.seconds)}</b></div>}</div>;
}
function Photo({ data, className = "" }: { data: ShareCupData; className?: string }) {
  return <div className={`cm-sc-img cm-sc-f ${className}`} style={{ backgroundImage: `url(${data.photo})` }} />;
}

type Style = { key: string; name: string; render: (data: ShareCupData, live: boolean) => ReactNode };

function Story({ data, live }: { data: ShareCupData; live: boolean }) {
  const { recipeLine } = cardText(data);
  const [step, setStep] = useState(data.pours.length - 1);
  useEffect(() => {
    if (!live || data.pours.length < 2) return;
    const timer = setInterval(() => setStep(current => (current + 1) % data.pours.length), 2600);
    return () => clearInterval(timer);
  }, [live, data.pours.length]);
  const pour = data.pours[Math.max(0, step)];
  return <div className="cm-sc-st2 cm-sc-sh"><Photo data={data} className="cm-sc-full" /><div className="gt" /><div className="gb" /><div className="bar"><i style={{ width: `${data.pours.length ? ((step + 1) / data.pours.length) * 100 : 100}%` }} /></div>
    <div className="hd"><span className="cm-sc-k">這一杯 · {md(data.completedAt)}</span><b>{data.title}</b></div>
    {pour && <div className="now"><small>{clock(pour.start)}　第 {step + 1} 段</small><span key={step}>{g(pour.grams)}</span></div>}
    <Pours data={data} active={step} />
    <div className="ft">{data.bean && <>{data.bean}<br /></>}{recipeLine}</div></div>;
}

const STYLES: Style[] = [
  { key: "cup", name: "這一杯", render: data => <div className="cm-sc-card"><div className="bg" style={{ backgroundImage: `url(${data.photo})` }} /><div className="cp" style={{ backgroundImage: `url(${data.photo})` }} /><div className="fd" /><div className="brand">CUPMASTER</div><div className="tx"><div className="m">{[`${data.completedAt.getMonth() + 1} 月 ${data.completedAt.getDate()} 日`, data.bean, data.title].filter(Boolean).join(" · ")}</div><div className="p">{data.feel}</div></div></div> },
  { key: "story", name: "限時動態", render: (data, live) => <Story data={data} live={live} /> },
  { key: "cover", name: "雜誌封面", render: data => <Cover data={data} /> },
  { key: "print", name: "白邊封面", render: data => <Print data={data} /> },
  { key: "polaroid", name: "拍立得", render: data => <Polaroid data={data} /> },
  { key: "ticket", name: "車票", render: data => <Ticket data={data} /> },
  { key: "receipt", name: "收據", render: data => <Receipt data={data} /> },
  { key: "postcard", name: "明信片", render: data => <Postcard data={data} /> },
];

function Cover({ data }: { data: ShareCupData }) {
  const { feelBreak, recipeLine, second, pourLine } = cardText(data);
  return <div className="cm-sc-cv cm-sc-sh"><Photo data={data} className="cm-sc-full" /><div className="gt" /><div className="gb" /><div className="mast">CUPMASTER</div><div className="sub">慢慢沖的一杯　{data.completedAt.getFullYear()}.{md(data.completedAt)}</div>
    <div className="cl"><div className="m">{[data.title, data.bean].filter(Boolean).join("　")}</div><h3>{feelBreak}</h3><div className="r">{recipeLine}{second && <><br />{second}</>}{pourLine && <><br />注水　{pourLine} g</>}</div></div></div>;
}
function Print({ data }: { data: ShareCupData }) {
  
  return <div className="cm-sc-pr cm-sc-sh"><div className="top"><b>CUPMASTER</b><span>{data.completedAt.getFullYear()}.{md(data.completedAt)}</span></div><div className="ph"><Photo data={data} className="cm-sc-full" /></div>
    <h3>{data.feel}</h3><div className="m">{[data.title, data.bean].filter(Boolean).join("　")}</div><Params data={data} /><Pours data={data} /></div>;
}
function Polaroid({ data }: { data: ShareCupData }) {
  const { ratio } = cardText(data);
  return <div className="cm-sc-pol cm-sc-sh"><Photo data={data} className="ph" /><div className="w"><span className="cm-sc-ul">{data.title}<Pen delay={0.8} /></span></div>
    <div className="hw"><span>{g(data.dose)} / {g(data.water)}</span>{ratio && <span>{ratio}</span>}{data.temp !== null && <span>{data.temp}°C</span>}{data.grind && <span>{data.grind}</span>}</div><Pours data={data} /><div className="cm-sc-k" style={{ marginTop: 8 }}>{[data.bean, md(data.completedAt), data.feel].filter(Boolean).join(" · ")}</div></div>;
}
function Ticket({ data }: { data: ShareCupData }) {
  const { ratio } = cardText(data);
  const step = data.pours.length ? 100 / data.pours.length : 20;
  return <div className="cm-sc-tk cm-sc-sh"><Photo data={data} className="side" /><div className="m"><div className="cm-sc-k">{data.bean ?? "這包豆子"} → 這一杯</div><div className="t">{data.title}</div>
    <div className="rail"><svg className="cm-sc-pen" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true"><path className="cm-sc-draw" style={{ ["--l" as string]: 210, ["--d" as string]: ".4s" }} d="M20 6 C 60 4, 140 8, 180 6" /></svg>{data.pours.map((pour, index) => <div key={index} className="st" style={{ left: `${index * step}%`, width: `${step}%` }}><i style={{ animationDelay: `${0.8 + index * 0.7}s` }} /><b>{Math.round(pour.grams)}</b>{clock(pour.start)}</div>)}</div>
    <div className="cm-sc-k">{[`${g(data.dose)} 粉`, ratio, data.temp !== null ? `${data.temp}°C` : null, data.grind].filter(Boolean).join(" · ")}</div></div>
    <div className="stub"><b>{md(data.completedAt)}</b>{data.seconds !== null && <>{clock(data.seconds)}<br /><br /></>}{data.feel.slice(0, 3)}<br />{data.feel.slice(3, 6)}</div></div>;
}
function Receipt({ data }: { data: ShareCupData }) {
  const { ratio } = cardText(data);
  const at = `${md(data.completedAt)} ${String(data.completedAt.getHours()).padStart(2, "0")}:${String(data.completedAt.getMinutes()).padStart(2, "0")}`;
  return <div className="cm-sc-rc cm-sc-sh"><div className="h">這一杯</div><div className="hs">{at}</div><Photo data={data} className="ph" />
    <div className="ln"><span>{data.bean ?? "豆子"}</span><span>{g(data.dose)}</span></div><div className="ln"><span>熱水{data.temp !== null ? ` ${data.temp}°C` : ""}</span><span>{g(data.water)}</span></div><div className="ln"><span>{data.title}</span><span>{ratio ?? "—"}</span></div>{data.grind && <div className="ln"><span>研磨</span><span>{data.grind}</span></div>}
    {data.pours.length > 0 && <><hr />{data.pours.map((pour, index) => <div className="ln" key={index}><span>{clock(pour.start)}　第 {index + 1} 段</span><span>{g(pour.grams)}</span></div>)}</>}
    <hr /><div className="tot"><span>{data.seconds !== null ? `合計 ${clock(data.seconds)}` : "合計"}</span><span>一杯好咖啡</span></div><div className="hs" style={{ marginTop: 6 }}>{data.feel}</div></div>;
}
function Postcard({ data }: { data: ShareCupData }) {
  const { ratio } = cardText(data);
  return <div className="cm-sc-pc cm-sc-sh"><Photo data={data} className="ph" /><div className="r"><div className="stamp"><Photo data={data} /></div>
    <svg className="cm-sc-pen pm" viewBox="0 0 70 70" aria-hidden="true"><circle className="cm-sc-draw" style={{ ["--l" as string]: 190, ["--d" as string]: ".5s" }} cx="35" cy="35" r="28" /><path className="cm-sc-draw" style={{ ["--l" as string]: 160, ["--d" as string]: "1.1s" }} d="M0 30 C 20 26, 50 34, 70 30 M0 40 C 20 36, 50 44, 70 40" /></svg>
    <div className="cm-sc-k">{md(data.completedAt)}{data.bean && <><br />{data.bean}</>}</div><div className="to">{data.feel}</div>
    <div className="addr"><div><span>{data.title}</span><b>{data.seconds !== null ? clock(data.seconds) : "—"}</b></div><div><span>粉 / 水</span><b>{g(data.dose)} / {g(data.water)}</b></div><div><span>水溫 · 比例</span><b>{[data.temp !== null ? `${data.temp}°C` : null, ratio].filter(Boolean).join(" · ") || "—"}</b></div>{data.grind && <div><span>研磨</span><b>{data.grind}</b></div>}{data.pours.length > 0 && <div><span>注水</span><b>{data.pours.map(pour => Math.round(pour.grams)).join("·")}</b></div>}</div></div></div>;
}

/** 卡片本身（含小小的 QR 和可選的豆袋），存圖時就拍這一塊。 */
function CardFace({ style, data, live, bag }: { style: Style; data: ShareCupData; live: boolean; bag: boolean }) {
  return <div className={`cm-sc-root is-${style.key}${bag ? " has-bag" : ""}${live ? " is-live" : ""}`}>
    {style.render(data, live)}
    <div className="cm-sc-qrb"><QrPath url={data.url} /></div>
    {bag && <div className="cm-sc-bagst"><BeanBag beanId={data.beanId} name={data.bean ?? ""} /></div>}
  </div>;
}

function Fit({ children, width, height, max = 1.1 }: { children: ReactNode; width: number; height: number; max?: number }) {
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const element = inner.current?.firstElementChild as HTMLElement | null;
    if (!element || !width || !height) return;
    setScale(Math.min(max, width / element.offsetWidth, height / element.offsetHeight));
  }, [width, height, max, children]);
  return <div className="cm-sc-fit" ref={inner} style={{ transform: `scale(${scale})` }}>{children}</div>;
}

export function QrSlip({ url, onClose }: { url: string; onClose: () => void }) {
  return createPortal(<div className="cm-sc-qr" role="dialog" aria-modal="true" aria-labelledby="cm-sc-qr-t" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="slip"><div className="kk">這一杯的配方</div><div className="tt" id="cm-sc-qr-t">掃一下，就能照著沖</div><div className="code"><QrPath url={url} /></div><div className="u">{url.replace(/^https?:\/\//, "")}</div><button type="button" className="x" onClick={onClose}>好</button></div>
  </div>, document.body);
}

export async function shareCupLink(data: Pick<ShareCupData, "title" | "url">): Promise<string | null> {
  const payload = { title: `這一杯 · ${data.title}`, text: "我今天這杯的配方，照著沖就好。", url: data.url };
  try { if (navigator.share) { await navigator.share(payload); return null; } } catch { return null; }
  try { await navigator.clipboard.writeText(data.url); return "連結已複製"; } catch { return "複製不了，請長按網址"; }
}

/** 原型 end.html「分享這一杯，選一種樣子」：左右滑換樣子、下面一排小圖、加豆袋、存成圖片、QR、傳給朋友。 */
export function ShareCards({ data, onClose }: { data: ShareCupData; onClose: () => void }) {
  const [index, setIndex] = useState(0), [bag, setBag] = useState(false), [qr, setQr] = useState(false), [toast, setToast] = useState(""), [busy, setBusy] = useState(false);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const carousel = useRef<HTMLDivElement>(null), strip = useRef<HTMLDivElement>(null), faces = useRef<(HTMLDivElement | null)[]>([]);
  useLayoutEffect(() => {
    const element = carousel.current; if (!element) return;
    const measure = () => setBox({ w: element.clientWidth - 60, h: element.clientHeight - 20 });
    measure(); const observer = new ResizeObserver(measure); observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    addEventListener("keydown", onKey); return () => removeEventListener("keydown", onKey);
  }, [onClose]);
  useEffect(() => {
    const thumb = strip.current?.children[index] as HTMLElement | undefined;
    if (thumb && strip.current) strip.current.scrollTo({ left: thumb.offsetLeft - strip.current.clientWidth / 2 + 27, behavior: "smooth" });
  }, [index]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(""), 2200); return () => clearTimeout(timer); }, [toast]);

  const onScroll = () => { const element = carousel.current; if (element) setIndex(Math.round(element.scrollLeft / element.clientWidth)); };
  const go = (next: number) => carousel.current?.scrollTo({ left: next * carousel.current.clientWidth, behavior: "smooth" });

  const saveImage = async () => {
    const node = faces.current[index]?.querySelector<HTMLElement>(".cm-sc-root");
    if (!node || busy) return;
    setBusy(true);
    try {
      const { toBlob } = await import("html-to-image");
      const blob = await toBlob(node, { pixelRatio: 3, cacheBust: true });
      if (!blob) throw new Error("empty");
      const file = new File([blob], `cupmaster-${md(data.completedAt).replace(".", "")}-${STYLES[index].key}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: data.title }); setBusy(false); return; }
      const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = file.name; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 4000);
      setToast("存好了");
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setToast("存不起來，請截圖");
    }
    setBusy(false);
  };

  return createPortal(<div className="cm-sc" role="dialog" aria-modal="true" aria-labelledby="cm-sc-name">
    <div className="cm-sc-bg" style={{ backgroundImage: `url(${data.photo})` }} aria-hidden="true" /><div className="cm-sc-fd" aria-hidden="true" />
    <div className="cm-sc-in">
      <button type="button" className="cm-sc-back" onClick={onClose}>‹ 返回</button>
      <div className="cm-sc-hd"><p className="cm-sc-meta">分享這一杯，選一種樣子</p><p className="cm-sc-nm" id="cm-sc-name" key={index}><span>{STYLES[index].name}</span><Pen delay={0.3} /></p></div>
      <div className="cm-sc-car" ref={carousel} onScroll={onScroll}>
        {STYLES.map((style, i) => <div key={style.key} className={`cm-sc-sl${i === index ? " is-on" : ""}`} ref={element => { faces.current[i] = element; }} aria-hidden={i !== index}>
          <Fit width={box.w} height={box.h}><CardFace style={style} data={data} live={i === index} bag={bag} /></Fit>
        </div>)}
      </div>
      <div className="cm-sc-bagrow"><button type="button" className={`cm-sc-addbag${bag ? " is-on" : ""}`} aria-pressed={bag} onClick={() => setBag(!bag)}><svg viewBox="0 0 14 14" aria-hidden="true" style={{ transform: bag ? "rotate(45deg)" : undefined }}><path d="M7 2v10M2 7h10" /></svg><span>{bag ? "拿掉豆袋" : "加豆袋"}</span></button></div>
      <div className="cm-sc-strip" ref={strip} role="tablist" aria-label="樣子">
        {STYLES.map((style, i) => <button type="button" role="tab" aria-selected={i === index} key={style.key} className={`cm-sc-th${i === index ? " is-on" : ""}`} onClick={() => go(i)}>
          <span className="bx" aria-hidden="true"><Fit width={52} height={68} max={1}><CardFace style={style} data={data} live={false} bag={false} /></Fit></span>
          <span className="lb">{style.name}<svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><path d="M2 4 C 30 2, 70 6, 98 3" /></svg></span>
        </button>)}
      </div>
      <div className="cm-sc-acts">
        <button type="button" onClick={saveImage} disabled={busy}><svg viewBox="0 0 30 30" aria-hidden="true"><path d="M5 7.5h20v15H5z M8 19l5-5 4 4 3-3 3 3 M19.5 11.2a1.2 1.2 0 1 0 0.1 0" /></svg>{busy ? "存起來…" : "存成圖片"}</button>
        <button type="button" onClick={() => setQr(true)}><svg viewBox="0 0 30 30" aria-hidden="true"><path d="M6 6h7v7H6z M17 6h7v7h-7z M6 17h7v7H6z M17 17h2 M22 17h2 M17 21h4 M23 21h1 M17 24h2 M21 24h3" /></svg>QR 碼</button>
        <button type="button" onClick={async () => { const note = await shareCupLink(data); if (note) setToast(note); }}><svg viewBox="0 0 30 30" aria-hidden="true"><path d="M15 18V5 M10.5 9.5 15 5l4.5 4.5 M10 13H7.5v12h15V13H20" /></svg>傳給朋友</button>
      </div>
      <p className="cm-sc-toast" role="status">{toast}</p>
    </div>
    {qr && <QrSlip url={data.url} onClose={() => setQr(false)} />}
  </div>, document.body);
}
