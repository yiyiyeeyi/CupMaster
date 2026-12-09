/**
 * 學手沖的小圖示從列表飛到那一篇的頁首（原型 v46 learn.js iconFly）。
 * 點列表時記下圖示的位置；那一篇打開時，頁首的圖示從那個位置沿一點弧線飛過去。
 */
const KEY = "cupmaster:learn-fly";
type Mark = { href: string; left: number; top: number; width: number; height: number; at: number };

let installed = false;
/** 在有學手沖列表的頁面呼叫一次：點了 /learn/* 的連結就記下裡面圖示的位置。 */
export function rememberLearnIconClicks() {
  if (installed || typeof document === "undefined") return;
  installed = true;
  document.addEventListener("click", event => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="/learn/"]') : null;
    const icon = link?.querySelector(".cm-learn-ic");
    if (!link || !icon) return;
    const box = icon.getBoundingClientRect();
    try { sessionStorage.setItem(KEY, JSON.stringify({ href: link.getAttribute("href") ?? "", left: box.left, top: box.top, width: box.width, height: box.height, at: Date.now() } satisfies Mark)); } catch { /* 存不了就不飛 */ }
  }, true);
}

/** 那一篇打開時呼叫：剛剛從列表點進來，就讓頁首圖示飛進來。 */
export function flyLearnIconIn(target: Element | null, href: string) {
  if (!target || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let mark: Mark | null = null;
  try { const raw = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); mark = raw ? JSON.parse(raw) as Mark : null; } catch { mark = null; }
  if (!mark || mark.href !== href || Date.now() - mark.at > 4000) return;
  const to = target.getBoundingClientRect();
  if (!to.width || !mark.width) return;
  const dx = mark.left - to.left, dy = mark.top - to.top, scale = mark.width / to.width;
  target.animate([
    { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, transformOrigin: "0 0" },
    { transform: `translate(${dx * .45}px, ${dy * .45 - 40}px) scale(${(scale + 1) / 2})`, transformOrigin: "0 0", offset: .5 },
    { transform: "none", transformOrigin: "0 0" },
  ], { duration: 520, easing: "cubic-bezier(.3, .7, .2, 1)" });
}
