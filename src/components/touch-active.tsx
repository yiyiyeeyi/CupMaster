"use client";

import { useEffect } from "react";

/** iOS Safari 只有在頁面上有 touchstart 監聽時才會套用 :active，按下回饋才會出現。 */
export function TouchActive() {
  useEffect(() => {
    const noop = () => {};
    document.addEventListener("touchstart", noop, { passive: true });
    return () => document.removeEventListener("touchstart", noop);
  }, []);
  return null;
}
