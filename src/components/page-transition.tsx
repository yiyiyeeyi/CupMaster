"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { directionFor } from "@/domain/page-direction";
import { isBottomNavigationVisible } from "@/domain/start-navigation";
import "./page-transition.css";

/**
 * 換頁轉場（原生 App 的空間感）：往裡走，新頁從右邊推進來；往外退，舊頁往右滑走、底下那頁回來；
 * 切底部分頁是換情境，只做很短的淡入。分頁列不跟著動。
 *
 * 做法：攔下站內連結的點擊，用瀏覽器的 View Transitions 拍下前後兩張畫面再動。
 * 不支援的瀏覽器、減少動態、按住修飾鍵、外部連結，一律照原本的方式直接換頁。
 * 自己有拿起來動畫的連結（豆櫃、探索的豆袋）標 data-no-vt，不接手。
 * 瀏覽器自己的返回手勢（iOS Safari 左緣滑）已經有動畫，不再疊一層。
 */
type StartViewTransition = (update: () => Promise<void>) => { finished: Promise<void> };

export function PageTransition() {
  const pathname = usePathname(), router = useRouter();
  const arrived = useRef<(() => void) | null>(null);

  useEffect(() => { arrived.current?.(); arrived.current = null; }, [pathname]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.target || link.hasAttribute("download") || link.closest("[data-no-vt]")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const start = (document as Document & { startViewTransition?: StartViewTransition }).startViewTransition?.bind(document);
      if (!start || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const dir = directionFor(window.location.pathname, url.pathname);
      if (!dir) return;
      event.preventDefault();
      const root = document.documentElement;
      root.dataset.vt = dir;
      // 分頁列只有在換頁前後「都在」時才固定不動；一邊有一邊沒有（點進去、退回分頁），
      // 它就是那一頁的一部分，跟著頁面一起滑，不留下一團模糊的殘影。
      if (isBottomNavigationVisible(window.location.pathname) !== isBottomNavigationVisible(url.pathname)) root.dataset.vtNav = "move";
      const transition = start(() => new Promise<void>(resolve => {
        const timer = window.setTimeout(resolve, 1500);
        // 不能等 requestAnimationFrame：轉場拍照期間瀏覽器暫停畫面更新，rAF 不會來
        arrived.current = () => { window.clearTimeout(timer); resolve(); };
        router.push(url.pathname + url.search + url.hash);
      }));
      transition.finished.finally(() => { delete root.dataset.vt; delete root.dataset.vtNav; });
    }
    // 捕獲階段：要比 next/link 自己的換頁早一步接手
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);

  return null;
}
