/** 收進日誌（原型 flow.js toJournal）：沖完頁記下這杯的位置，日誌那一篇從那裡飛進來。只存在這個分頁。 */
const KEY = "cupmaster:journal-fly";

export function rememberFlyFrom(brewId: string) {
  try {
    const el = document.querySelector(".cm-taste-head") ?? document.querySelector(".cm-taste-body");
    if (!el) return;
    const r = el.getBoundingClientRect(), size = Math.min(r.width, 220);
    sessionStorage.setItem(KEY, JSON.stringify({ brewId, x: r.left + r.width / 2 - size / 2, y: r.top + r.height / 2 - size * .375, w: size, at: Date.now() }));
  } catch { /* 沒有就不飛，直接出現 */ }
}

/** 讓那一篇的圖從沖完頁的位置飛到它自己的位置；沒有紀錄、太久以前、或要少動畫時就什麼都不做。 */
export function flyIntoJournal(brewId: string, target: HTMLElement): boolean {
  let from: { brewId: string; x: number; y: number; w: number; at: number } | null = null;
  try { const raw = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); from = raw ? JSON.parse(raw) : null; } catch { return false; }
  if (!from || from.brewId !== brewId || Date.now() - from.at > 15_000) return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const to = target.getBoundingClientRect(); if (!to.width) return false;
  const scale = from.w / to.width, dx = from.x - to.left, dy = from.y - to.top;
  target.animate([
    { transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(-2deg)`, borderRadius: "50%", opacity: .2, offset: 0 },
    { transform: `translate(${dx * .45}px, ${dy * .45 - 40}px) scale(${(scale + 1) / 2}) rotate(-1deg)`, borderRadius: "30%", opacity: 1, offset: .5 },
    { transform: "none", borderRadius: "6px", opacity: 1, offset: 1 },
  ], { duration: 900, easing: "cubic-bezier(.2,.9,.25,1.12)", fill: "backwards" });
  const bag = target.querySelector(".cm-jr-still");
  bag?.animate([{ transform: "translate(30px, 40px) rotate(14deg)", opacity: 0 }, { transform: "rotate(4deg)", opacity: 1 }], { duration: 700, delay: 600, easing: "cubic-bezier(.2,.9,.25,1.3)", fill: "backwards" });
  return true;
}
