"use client";
import { useEffect, useRef, useState } from "react";
import "./opening-splash.css";

/**
 * 開場 C（品牌定稿 2026-12-14，cupmaster-ui/brand-final-v2/README.md、splash-v3 ?v=C）：
 * 白底，黑色標誌淡入、繞圈從中心畫出來，CUPMASTER 淡入；標誌往上淡出，探索頁從下面 14px 浮上來。約 2.4 秒，點一下略過。
 * 只在每次打開 App 落在探索頁時播一次（sessionStorage）；減少動態時不播。沒有音效、沒有震動。
 */
const KEY = "cupmaster:opened";
/** 在 <head> 先跑：要播開場就先把頁面藏起來，避免探索頁先閃一下。 */
export const OPENING_SCRIPT = `try{if((location.pathname==="/"||location.pathname==="/discover")&&!sessionStorage.getItem("${KEY}")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("cm-opening")}catch(e){}`;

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
const E = "cubic-bezier(.45,0,.2,1)";

export function OpeningSplash() {
  const [on, setOn] = useState(false);
  const root = useRef<HTMLDivElement>(null), logo = useRef<HTMLDivElement>(null), word = useRef<HTMLImageElement>(null), cut = useRef<SVGPathElement>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setOn(document.documentElement.classList.contains("cm-opening")));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!on || !root.current || !logo.current || !word.current || !cut.current) return;
    try { sessionStorage.setItem(KEY, "1"); } catch { /* 無痕模式也照常播完 */ }
    const shell = document.querySelector<HTMLElement>(".app-shell");
    const at = (el: Element, k: Keyframe[], delay: number, dur: number, easing = E, fill: FillMode = "both") => el.animate(k, { delay: delay * 1000, duration: dur * 1000, easing, fill });
    const list = [
      at(logo.current, [{ opacity: 0, transform: "translate(-50%,-50%) translateY(6px)" }, { opacity: 1, transform: "translate(-50%,-50%)" }], 0, .5),
      at(cut.current, [{ strokeDashoffset: 1.02 }, { strokeDashoffset: 0 }], .35, .9),
      at(word.current, [{ opacity: 0 }, { opacity: 1 }], .5, .5, "ease"),
      at(logo.current, [{ opacity: 1, transform: "translate(-50%,-50%)" }, { opacity: 0, transform: "translate(-50%,-50%) translateY(-24px) scale(.9)" }], 1.6, .5, E, "forwards"),
      at(word.current, [{ opacity: 1 }, { opacity: 0 }], 1.6, .4, "ease", "forwards"),
      at(root.current, [{ backgroundColor: "#fff" }, { backgroundColor: "rgba(255,255,255,0)" }], 1.85, .01, "linear", "forwards"),
    ];
    document.documentElement.classList.remove("cm-opening");
    if (shell) list.push(at(shell, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], 1.85, .55, "cubic-bezier(.2,.8,.2,1)", "backwards"));
    let done = false;
    const end = () => { if (done) return; done = true; list.forEach(animation => animation.finish()); setOn(false); };
    const timer = setTimeout(end, 2450);
    const skip = () => end();
    root.current.addEventListener("pointerdown", skip);
    const node = root.current;
    return () => { clearTimeout(timer); node.removeEventListener("pointerdown", skip); };
  }, [on]);

  if (!on) return null;
  return <div className="cm-opening-splash" ref={root} aria-hidden="true">
    <div className="cm-os-logo" ref={logo}>
      <svg viewBox="6 14 88 90"><defs><mask id="cm-os-m" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="110"><rect x="0" y="0" width="100" height="110" fill="#000" /><path d={CONE} fill="#fff" stroke="#fff" strokeWidth="8" strokeLinejoin="round" /><rect x="31" y="78" width="38" height="7" rx="3.5" fill="#fff" /><path d={DROP} fill="#fff" /><path ref={cut} d={SWIRL} pathLength={1} fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 2" strokeDashoffset="1.02" /></mask></defs><rect x="0" y="0" width="100" height="110" fill="#1E1F22" mask="url(#cm-os-m)" /></svg>
    </div>
    {/* eslint-disable-next-line @next/next/no-img-element -- 品牌字標是轉成外框的 SVG，不經 next/image。 */}
    <img className="cm-os-word" ref={word} src="/brand/wordmark-ink.svg" alt="" />
  </div>;
}
