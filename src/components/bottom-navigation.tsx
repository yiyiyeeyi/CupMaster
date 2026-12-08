"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { getActiveNavigationHref, isBottomNavigationVisible, safePrepareReturnTo } from "@/domain/start-navigation";
import "./app-tab-bar.css";
export { getActiveNavigationHref } from "@/domain/start-navigation";

/* 原型 v46 的五分頁圖示：fl＝選中時填滿，in＝選中時反白的內線 */
const icons = {
  discover: <><circle className="fl" cx="12" cy="12" r="8.6" /><path className="in" d="M14.9 9.1l-1.6 4.2-4.2 1.6 1.6-4.2z" /></>,
  collection: <><ellipse className="fl" cx="12" cy="12" rx="6.4" ry="8.6" transform="rotate(28 12 12)" /><path className="in" d="M15.2 5.6C12.4 7.6 13.6 10.6 12 12.6S8.6 16.4 8.8 18.4" /></>,
  brew: <><path className="fl" d="M4.2 4.6h15.6l-5.6 8.8h-4.4z" /><path d="M17.6 6.6c2.2 0 2.4 3-.4 3.6M9.4 15.4h5.2M6.8 19.6c.6-2.6 2.6-4.2 5.2-4.2s4.6 1.6 5.2 4.2z" /><path className="in" d="M9.8 7.6l2.2 3.4 2.2-3.4" /></>,
  journal: <><path className="fl" d="M6.4 4.2h10.4a1.4 1.4 0 0 1 1.4 1.4v12.8a1.4 1.4 0 0 1-1.4 1.4H6.4z" /><path d="M6.4 4.2v15.6" /><path className="in" d="M9.6 8.6h5.4M9.6 11.6h3.6" /></>,
  me: <><circle className="fl" cx="12" cy="8.6" r="3.6" /><path className="fl" d="M4.8 19.6c.8-3.6 3.6-5.6 7.2-5.6s6.4 2 7.2 5.6z" /></>,
};

export function BottomNavigation() {
  const pathname = usePathname(), params = useSearchParams();
  if (!isBottomNavigationVisible(pathname, params.toString())) return null;
  const active = getActiveNavigationHref(pathname), returnTo = safePrepareReturnTo(`${pathname}${params.size ? `?${params}` : ""}`);
  const items = [
    { href: "/discover", label: "探索", icon: "discover" },
    { href: "/collection", label: "豆櫃", icon: "collection" },
    { href: `/brew/prepare?entry=quick&returnTo=${encodeURIComponent(returnTo)}`, label: "沖", icon: "brew" },
    { href: "/journal", label: "日誌", icon: "journal" },
    { href: "/me", label: "我", icon: "me" },
  ] as const;
  const isActive = (item: (typeof items)[number]) => item.icon === "brew" ? active === "/brew/prepare" : item.href === active;
  const activeIndex = items.findIndex(isActive);
  return (
    <nav aria-label="主選單" className="cm-tabbar">
      {activeIndex >= 0 && <i className="cm-tabbar-ind" aria-hidden="true" style={{ transform: `translateX(${activeIndex * 100}%)` }} />}
      {items.map(item => {
        const current = isActive(item);
        return (
          <Link key={item.label} href={item.href} aria-current={current ? "page" : undefined} className="cm-tabbar-item" data-on={current || undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{icons[item.icon]}</svg>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
