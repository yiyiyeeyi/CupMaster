"use client";
import { useCallback, useEffect, useState } from "react";

export type LiveLayout = "full" | "paper";
const KEY = "cupmaster:live-layout";

/** 沖煮中的版面，記在這支手機上（原型 v46 cm-pref.live）。 */
export function useLiveLayout(): [LiveLayout, (layout: LiveLayout) => void] {
  const [layout, setLayout] = useState<LiveLayout>("full");
  useEffect(() => {
    const timer = window.setTimeout(() => { try { if (window.localStorage.getItem(KEY) === "paper") setLayout("paper"); } catch { /* 讀不到就用全螢幕 */ } }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const change = useCallback((next: LiveLayout) => {
    setLayout(next);
    try { window.localStorage.setItem(KEY, next); } catch { /* 存不了也照樣換 */ }
  }, []);
  return [layout, change];
}
