"use client";
import { useEffect, useRef, useState } from "react";
import "./opening-splash.css";

/**
 * 開場（2026-12-17 定案，取代 2026-12-14 的白底版）：影片是水注在咖啡粉上，節奏是「慢慢浮現」。
 * 先只有壓暗、帶底片噪點的影片；2.4 秒後標誌和 CUPMASTER 才在正中間浮上來，繞圈慢慢畫出來；
 * 接著畫面轉成白底，標誌從白色換成黑色，再淡出，探索頁浮上來。約 8.4 秒，點一下略過。
 * 每天第一次打開 App 落在探索頁時播一次；減少動態時不播。沒有聲音、沒有震動。
 * 影片還沒載好或不能自動播放時不等它：暗底加標誌照樣播完。
 * 影片：Pexels 7118134，去掉聲音、取 0.6–8.4 秒。
 */
const KEY = "cupmaster:opened-on";
const TOTAL = 8400;
/** 在 <head> 先跑：要播開場就先把頁面藏起來，避免探索頁先閃一下。 */
export const OPENING_SCRIPT = `try{if((location.pathname==="/"||location.pathname==="/discover")&&localStorage.getItem("${KEY}")!==new Date().toDateString()&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("cm-opening")}catch(e){}`;

const f = (n: number) => n.toFixed(2);
const CONE = "M17 30 A33 10.5 0 0 1 83 30 L61 70 H39 Z";
const SWIRL = (() => {
  let d = "";
  for (let i = 0; i <= 220; i++) {
    const t = i / 220, a = -Math.PI * .15 + t * 1.3 * 2 * Math.PI, r = 4.8 + (27.5 - 4.8) * Math.pow(t, .85) * (1 + .04 * Math.sin(t * 9 + 1));
    d += `${i ? "L" : "M"}${f(50 + r * Math.cos(a) + 1.2 * t + .5 * Math.sin(t * 13))} ${f(31 + r * .33 * Math.sin(a) + .35 * Math.sin(t * 11 + 2))}`;
  }
  return d;
})();
const DROP = (() => { const s = 3.6, X = 50, Y = 97.5; return `M${X} ${f(Y - s * 1.55)} C${f(X + s * .25)} ${f(Y - s * .85)} ${f(X + s)} ${f(Y - s * .3)} ${f(X + s)} ${f(Y + s * .2)} A${s} ${s} 0 0 1 ${f(X - s)} ${f(Y + s * .2)} C${f(X - s)} ${f(Y - s * .3)} ${f(X - s * .25)} ${f(Y - s * .85)} ${X} ${f(Y - s * 1.55)} Z`; })();

/** [毫秒, 透明度]：整段 8.4 秒裡每一層的淡入淡出。 */
type Stop = readonly [at: number, opacity: number];
const FILM: readonly Stop[] = [[0, 0], [1500, 1], [5400, 1], [6900, 0], [TOTAL, 0]];
const LIGHT: readonly Stop[] = [[0, 0], [2400, 0], [4000, 1], [5600, 1], [6400, 0], [TOTAL, 0]];
const INK: readonly Stop[] = [[0, 0], [5600, 0], [6400, 1], [7100, 1], [7900, 0], [TOTAL, 0]];
const VEIL: readonly Stop[] = [[0, 0], [5200, 0], [6600, 1], [7300, 1], [TOTAL, 0]];
const DARK: readonly Stop[] = [[0, 1], [6600, 1], [6601, 0], [TOTAL, 0]];
const fade = (el: Element, stops: readonly Stop[]) => el.animate(stops.map(([at, opacity]) => ({ offset: at / TOTAL, opacity, easing: "ease-in-out" })), { duration: TOTAL, fill: "both" });

/** 會動的底片噪點：先做幾張雜訊，輪流畫上去。噪點不做進影片，檔案才小。 */
function startGrain(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  const tiles = Array.from({ length: 5 }, () => {
    const tile = context.createImageData(canvas.width, canvas.height);
    for (let i = 0; i < tile.data.length; i += 4) {
      tile.data[i] = tile.data[i + 1] = tile.data[i + 2] = Math.random() * 255;
      tile.data[i + 3] = 255;
    }
    return tile;
  });
  let n = 0;
  const draw = () => { n = (n + 1 + Math.floor(Math.random() * 4)) % tiles.length; context.putImageData(tiles[n], 0, 0); };
  draw();
  const timer = setInterval(draw, 80);
  return () => clearInterval(timer);
}

/** 標誌加字標。白的和墨色的各放一份，轉場時交叉淡化；遮罩的 id 不能重複。 */
function Brand({ id }: { id: string }) {
  return <>
    <svg className="lg" viewBox="6 14 88 90"><defs><mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="110"><rect x="0" y="0" width="100" height="110" fill="#000" /><path d={CONE} fill="#fff" stroke="#fff" strokeWidth="8" strokeLinejoin="round" /><rect x="31" y="78" width="38" height="7" rx="3.5" fill="#fff" /><path d={DROP} fill="#fff" /><path className="cut" d={SWIRL} pathLength={1} fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 2" strokeDashoffset="1.02" /></mask></defs><rect x="0" y="0" width="100" height="110" fill="currentColor" mask={`url(#${id})`} /></svg>
    {/* eslint-disable-next-line @next/next/no-img-element -- 品牌字標是轉成外框的 SVG，不經 next/image。 */}
    <img src="/brand/wordmark-ink.svg" alt="" />
  </>;
}

export function OpeningSplash() {
  const [on, setOn] = useState(false);
  const root = useRef<HTMLDivElement>(null), dark = useRef<HTMLDivElement>(null), film = useRef<HTMLDivElement>(null), video = useRef<HTMLVideoElement>(null), grain = useRef<HTMLCanvasElement>(null), veil = useRef<HTMLDivElement>(null), light = useRef<HTMLDivElement>(null), ink = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setOn(document.documentElement.classList.contains("cm-opening")));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!on || !root.current || !dark.current || !film.current || !video.current || !grain.current || !veil.current || !light.current || !ink.current) return;
    try { localStorage.setItem(KEY, new Date().toDateString()); } catch { /* 無痕模式也照常播完 */ }
    const node = root.current, clip = video.current, shell = document.querySelector<HTMLElement>(".app-shell");
    // React 不會把 muted 寫進屬性，iPhone 要有它才准自動播放。
    clip.muted = true;
    // 正式網站的靜態檔不支援分段讀取，iPhone 會拒播；先整支抓下來（約 1MB）再從記憶體播。
    const loading = new AbortController();
    let source = "";
    void (async () => {
      try {
        const response = await fetch("/video/opening.mp4", { signal: loading.signal });
        if (!response.ok) return;
        const film = await response.blob();
        if (loading.signal.aborted) return;
        source = URL.createObjectURL(film);
        clip.src = source;
        await clip.play();
      } catch { /* 沒載到，或省電模式不給播：只看暗底和標誌 */ }
    })();
    const stopGrain = startGrain(grain.current);
    const list = [
      fade(film.current, FILM), fade(light.current, LIGHT), light.current.animate([{ transform: "translateY(14px)" }, { transform: "none" }], { delay: 2400, duration: 1800, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" }), fade(ink.current, INK), fade(veil.current, VEIL), fade(dark.current, DARK),
      ...[...node.querySelectorAll(".cut")].map(cut => cut.animate([{ strokeDashoffset: 1.02 }, { strokeDashoffset: 0 }], { delay: 2900, duration: 2600, easing: "cubic-bezier(.45,0,.25,1)", fill: "both" })),
    ];
    document.documentElement.classList.remove("cm-opening");
    if (shell) list.push(shell.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { delay: 7100, duration: 1300, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" }));
    const end = () => { clearTimeout(timer); list.forEach(animation => animation.finish()); setOn(false); };
    const timer = setTimeout(end, TOTAL);
    node.addEventListener("pointerdown", end);
    return () => { clearTimeout(timer); loading.abort(); if (source) URL.revokeObjectURL(source); stopGrain(); node.removeEventListener("pointerdown", end); };
  }, [on]);

  if (!on) return null;
  return <div className="cm-opening-splash" ref={root} aria-hidden="true">
    <div className="cm-os-dark" ref={dark} />
    <div className="cm-os-film" ref={film}>
      <video ref={video} muted playsInline preload="auto" onPlaying={event => event.currentTarget.classList.add("on")} />
      <canvas ref={grain} width={300} height={650} />
    </div>
    <div className="cm-os-veil" ref={veil} />
    <div className="cm-os-brand light" ref={light}><Brand id="cm-os-light" /></div>
    <div className="cm-os-brand ink" ref={ink}><Brand id="cm-os-ink" /></div>
  </div>;
}
