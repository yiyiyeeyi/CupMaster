"use client";

import { useEffect } from "react";
import "./keyboard-state.css";

/**
 * 鍵盤開著的時候（原型 v46 的 .kb / .typing）：底部的分頁列和主要按鈕先讓開，打完字再回來，
 * 不會卡在鍵盤上面或被鍵盤蓋住一半。
 * cm-typing：正在輸入框裡打字；cm-kb：畫面被鍵盤吃掉超過兩成（iPhone 收鍵盤後也靠它確認高度回來了）。
 */
const TEXT = "input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]):not([type=file]), textarea, [contenteditable='true']";

export function KeyboardState() {
  useEffect(() => {
    const root = document.documentElement, vv = window.visualViewport;
    let blurTimer = 0;
    const measure = () => { root.classList.toggle("cm-kb", !!vv && vv.height < window.innerHeight * 0.78); };
    const onFocusIn = (e: FocusEvent) => {
      if (e.target instanceof Element && e.target.matches(TEXT)) { window.clearTimeout(blurTimer); root.classList.add("cm-typing"); }
    };
    // 從一個輸入框跳到下一個時，中間會先失焦一下；等一下再決定，按鈕才不會閃
    const onFocusOut = () => { window.clearTimeout(blurTimer); blurTimer = window.setTimeout(() => { if (!document.activeElement?.matches(TEXT)) root.classList.remove("cm-typing"); }, 60); };
    vv?.addEventListener("resize", measure);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      vv?.removeEventListener("resize", measure);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      window.clearTimeout(blurTimer);
      root.classList.remove("cm-kb", "cm-typing");
    };
  }, []);
  return null;
}
