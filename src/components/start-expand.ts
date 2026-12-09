/** 按「開始沖」：按鈕展開成沖煮畫面（原型 v46 native.js go.onclick / bSet）。
 *  一層暖深底從按鈕的位置撐滿整個畫面，後面的準備頁縮小變暗；撐到一半就換頁，
 *  沖煮頁本來就是深底，換過去後這層再淡掉。不想要動態的人直接換頁。 */
export function expandIntoBrew(from: HTMLElement, go: () => void) {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { go(); return; }
  const r = from.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, { position: "fixed", inset: "0", zIndex: "1000", background: "#16120E", pointerEvents: "none" });
  document.body.appendChild(layer);
  const start = `inset(${r.top}px ${W - r.right}px ${H - r.bottom}px ${r.left}px round 28px)`;
  const grow = layer.animate([{ clipPath: start }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 560, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
  const page = from.closest("main");
  page?.animate([{ transform: "none", filter: "none" }, { transform: "scale(.94)", filter: "brightness(.65)" }], { duration: 560, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
  window.setTimeout(go, 300);
  void grow.finished.then(() => window.setTimeout(() => {
    const fade = layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: "ease-out", fill: "forwards" });
    void fade.finished.then(() => layer.remove());
  }, 650));
}
