"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isBottomNavigationVisible } from "@/domain/start-navigation";

/**
 * 從畫面左邊往右滑，回上一頁（原型 v46 的 .pg 也是這樣）。
 *
 * 只在「加到主畫面」的 App 模式開：iPhone 的這個模式沒有系統返回手勢，要自己做；
 * 在瀏覽器分頁裡，Safari 和 Android 自己的邊緣手勢已經會返回，再疊一層會打架。
 * 只在點進去的頁面（沒有分頁列）有效，回到哪裡跟左上角的返回按鈕一樣。
 *
 * 手指按住期間，頁面 1:1 跟著走；放手時看距離和速度決定回去還是彈回。
 * 頁面用 left 移動而不是 transform，裡面固定在螢幕上的按鈕才不會被帶跑；那些按鈕另外用 translate 跟著走。
 */
const EDGE = 24;

type StartViewTransition = (update: () => Promise<void>) => { finished: Promise<void> };

function backLink(): HTMLAnchorElement | null {
  for (const link of document.querySelectorAll<HTMLAnchorElement>("main a[href]")) {
    const box = link.getBoundingClientRect();
    if (box.width > 0 && box.top < 120 && box.left < 120) return link;
  }
  return null;
}

function standalone() {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
}

export function EdgeSwipeBack() {
  const pathname = usePathname(), router = useRouter();

  useEffect(() => {
    if (isBottomNavigationVisible(pathname) || !standalone()) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let page: HTMLElement | null = null, fixed: HTMLElement[] = [], href: string | null = null;
    let startX = 0, startY = 0, lastX = 0, lastT = 0, velocity = 0, dx = 0;
    let tracking = false, dragging = false;

    const place = (x: number) => {
      if (!page) return;
      page.style.left = `${x}px`;
      for (const el of fixed) el.style.translate = x ? `${x}px 0` : "";
    };
    const reset = () => {
      if (page) { page.style.position = ""; page.style.left = ""; page.style.boxShadow = ""; }
      for (const el of fixed) el.style.translate = "";
      document.body.style.background = "";
      page = null; fixed = []; href = null;
    };
    const animate = (from: number, to: number, duration: number, done: () => void) => {
      if (!page || reduced) { done(); return; }
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration), eased = 1 - Math.pow(1 - t, 3);
        place(from + (to - from) * eased);
        if (t < 1) requestAnimationFrame(tick); else done();
      };
      requestAnimationFrame(tick);
    };

    const onStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (e.touches.length !== 1 || touch.clientX > EDGE) return;
      href = backLink()?.getAttribute("href") ?? null;
      if (!href) return;
      tracking = true; dragging = false; dx = 0; velocity = 0;
      startX = lastX = touch.clientX; startY = touch.clientY; lastT = performance.now();
    };
    const onMove = (e: TouchEvent) => {
      if (!tracking) return;
      const touch = e.touches[0], mx = touch.clientX - startX, my = touch.clientY - startY;
      if (!dragging) {
        if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
        if (Math.abs(my) > Math.abs(mx) || mx < 0) { tracking = false; return; }
        dragging = true;
        page = document.querySelector("main");
        if (!page) { tracking = false; return; }
        fixed = [...page.querySelectorAll<HTMLElement>("*")].filter(el => getComputedStyle(el).position === "fixed");
        page.style.position = "relative";
        page.style.boxShadow = "-12px 0 30px rgba(0, 0, 0, .08)";
        document.body.style.background = "var(--color-surface-sunk)";
      }
      if (e.cancelable) e.preventDefault();
      dx = Math.max(0, mx);
      const now = performance.now();
      velocity = (touch.clientX - lastX) / Math.max(1, now - lastT);
      lastX = touch.clientX; lastT = now;
      place(dx);
    };
    const onEnd = () => {
      if (!tracking) return;
      tracking = false;
      if (!dragging) { href = null; return; }
      dragging = false;
      const width = window.innerWidth, target = href;
      if ((dx > width * 0.35 || velocity > 0.5) && target) {
        animate(dx, width, Math.max(120, Math.min(260, (width - dx) / Math.max(velocity, 1.4))), () => {
          const start = (document as Document & { startViewTransition?: StartViewTransition }).startViewTransition?.bind(document);
          if (!start || reduced) { reset(); router.push(target); return; }
          const root = document.documentElement;
          root.dataset.vt = "swipe";
          const before = window.location.pathname;
          const transition = start(() => new Promise<void>(resolve => {
            reset();
            router.push(target);
            const began = performance.now();
            const wait = () => { if (window.location.pathname !== before || performance.now() - began > 1500) resolve(); else window.setTimeout(wait, 16); };
            wait();
          }));
          transition.finished.finally(() => { delete root.dataset.vt; });
        });
      } else {
        animate(dx, 0, 380, reset);
      }
    };

    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd);
    document.addEventListener("touchcancel", onEnd);
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onEnd);
      reset();
    };
  }, [pathname, router]);

  return null;
}
