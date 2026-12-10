"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import "./top-bar.css";

/**
 * 每一頁共用的頂部列（原型 v46 的 .tb）：左邊一顆圓的返回鍵，右邊放這頁的動作（存起來、新增、設定），都是 44px 的圓鈕。
 * 固定在最上面，往下捲時按鈕換成白底浮起來，後面淡出一層底色，標題縮成中間的小膠囊。
 * 頁面本身的大標題寫在列的下面；這裡的 title 只在捲下去後出現。
 *
 * tone="photo"：頁首是照片時，按鈕先用半透明白字，捲下去才換成白底黑字。
 * spacer：預設會在原處留一列的高度；頁面自己已經留了位置（照片頁首、大標題有自己的上距）就關掉。
 */
export type TopBarBack = { href: string; label: string } | { onClick: () => void; label: string };

export function TopBar({ back, title, children, tone, spacer = true }: { back?: TopBarBack; title?: string; children?: ReactNode; tone?: "photo"; spacer?: boolean }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const update = () => {
      const y = window.scrollY, el = bar.current; if (!el) return;
      el.toggleAttribute("data-sc", y > (tone === "photo" ? 200 : 6));
      el.toggleAttribute("data-title", y > (tone === "photo" ? 260 : 72));
    };
    update(); window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [tone]);
  const icon = <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.6 4.2C10.4 6.3 8.4 8.2 6.6 10c1.9 1.8 3.9 3.8 6 5.9" /></svg>;
  return <>
    <div ref={bar} className="cm-topbar" data-tone={tone}>
      {back && ("href" in back
        ? <Link href={back.href} className="cm-tb-btn" aria-label={back.label}>{icon}</Link>
        : <button type="button" className="cm-tb-btn" aria-label={back.label} onClick={back.onClick}>{icon}</button>)}
      {title && <span className="cm-tb-title" aria-hidden="true">{title}</span>}
      <div className="cm-tb-end">{children}</div>
    </div>
    {spacer && <div className="cm-topbar-sp" aria-hidden="true" />}
  </>;
}

/** 頂部列右邊的圖示：書籤（存起來）、加號、設定齒輪。 */
export const TopBarIcon = {
  save: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.4 3.4h9.2v13.4L10 13.2l-4.6 3.6z" /></svg>,
  add: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>,
  edit: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 16h3.2L15.6 7.6a1.6 1.6 0 0 0 0-2.3l-.9-.9a1.6 1.6 0 0 0-2.3 0L4 12.8Z" /></svg>,
  gear: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" /></svg>,
};
