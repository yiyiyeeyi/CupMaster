"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";

/**
 * 從下面升起的浮層：打開時從底下滑上來；手指往下拖會 1:1 跟著走，放手時看距離和速度決定收掉還是彈回；
 * 關掉時往下滑走，不是直接消失。只動 CSS 的 translate（不碰元件自己的 transform），減少動態時直接出現和消失。
 *
 * 回傳的 dismiss() 給「關閉」按鈕、點背景、Esc 用：先滑下去，滑完才呼叫 onDismiss。
 */
const SKIP = "input, textarea, select, [role='slider'], [data-no-drag]";
const SPRING = "cubic-bezier(.2, .9, .25, 1)";
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function scrollerOf(target: EventTarget | null, root: HTMLElement): HTMLElement | null {
  let node = target instanceof HTMLElement ? target : null;
  while (node) {
    if (node.scrollHeight > node.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(node).overflowY)) return node;
    if (node === root) return null;
    node = node.parentElement;
  }
  return null;
}

function currentY(el: HTMLElement): number {
  const value = getComputedStyle(el).translate;
  if (!value || value === "none") return 0;
  const parts = value.split(" ");
  return parseFloat(parts[1] ?? "0") || 0;
}

export function useBottomSheet(ref: RefObject<HTMLElement | null>, open: boolean, onDismiss: () => void): (after?: () => void) => void {
  const dismissRef = useRef(onDismiss);
  const leaving = useRef(false);
  useEffect(() => { dismissRef.current = onDismiss; }, [onDismiss]);

  const slideOut = useCallback((velocity = 0, after?: () => void) => {
    const el = ref.current;
    const done = after ?? dismissRef.current;
    if (!el || reduced()) { done(); return; }
    if (leaving.current) return;
    leaving.current = true;
    const from = currentY(el), to = el.offsetHeight + 40;
    const duration = Math.max(140, Math.min(300, (to - from) / Math.max(velocity, 1.2)));
    el.style.translate = "";
    const anim = el.animate([{ translate: `0 ${from}px` }, { translate: `0 ${to}px` }], { duration, easing: "cubic-bezier(.3, .6, .4, 1)", fill: "forwards" });
    anim.onfinish = () => { leaving.current = false; done(); };
  }, [ref]);

  useEffect(() => {
    const el = ref.current;
    if (!open || !el) return;
    leaving.current = false;
    if (!reduced()) el.animate([{ translate: `0 ${el.offsetHeight + 40}px` }, { translate: "0 0" }], { duration: 480, easing: SPRING });

    let startY = 0, lastY = 0, lastT = 0, velocity = 0, dy = 0;
    let tracking = false, dragging = false, justDragged = false;
    let scroller: HTMLElement | null = null;

    const begin = (y: number, target: EventTarget | null) => {
      if (leaving.current || (target instanceof Element && target.closest(SKIP))) return;
      scroller = scrollerOf(target, el);
      tracking = true; dragging = false; dy = 0; velocity = 0;
      startY = lastY = y; lastT = performance.now();
    };
    const move = (y: number): boolean => {
      if (!tracking) return false;
      if (!dragging) {
        const d = y - startY;
        if (Math.abs(d) < 6) return false;
        if (d < 0 || (scroller && scroller.scrollTop > 0)) { tracking = false; return false; }
        dragging = true; startY = y; lastY = y; lastT = performance.now();
        el.getAnimations().forEach(a => a.cancel());
      }
      dy = y - startY;
      const now = performance.now();
      velocity = (y - lastY) / Math.max(1, now - lastT);
      lastY = y; lastT = now;
      // 往上拉超過原位：橡皮筋，越拉越緊
      el.style.translate = `0 ${dy >= 0 ? dy : -Math.sqrt(-dy) * 2.5}px`;
      return true;
    };
    const end = () => {
      if (!tracking) return;
      tracking = false;
      if (!dragging) return;
      dragging = false; justDragged = true;
      window.setTimeout(() => { justDragged = false; }, 0);
      if (dy > el.offsetHeight * 0.3 || velocity > 0.5) { slideOut(velocity); return; }
      const from = currentY(el);
      el.style.translate = "";
      if (!reduced()) el.animate([{ translate: `0 ${from}px` }, { translate: "0 0" }], { duration: 420, easing: SPRING });
    };

    const onTouchStart = (e: TouchEvent) => begin(e.touches[0].clientY, e.target);
    const onTouchMove = (e: TouchEvent) => { if (move(e.touches[0].clientY) && e.cancelable) e.preventDefault(); };
    const onPointerDown = (e: PointerEvent) => { if (e.pointerType === "mouse" && e.button === 0) begin(e.clientY, e.target); };
    const onPointerMove = (e: PointerEvent) => { if (e.pointerType === "mouse") move(e.clientY); };
    const onPointerUp = (e: PointerEvent) => { if (e.pointerType === "mouse") end(); };
    const onClick = (e: MouseEvent) => { if (justDragged) { e.preventDefault(); e.stopPropagation(); } };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    el.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    el.addEventListener("click", onClick, true);
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
      el.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      el.removeEventListener("click", onClick, true);
    };
  }, [open, ref, slideOut]);

  return useCallback((after?: () => void) => slideOut(0, after), [slideOut]);
}
