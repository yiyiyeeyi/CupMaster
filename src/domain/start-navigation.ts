export type StartQuery = Record<string, string | string[] | undefined>;
export function safePrepareReturnTo(value?: string) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/discover";
  try {
    const url = new URL(value, "https://cupmaster.local");
    return url.origin === "https://cupmaster.local" && (["/discover", "/journal", "/me", "/collection", "/brew"].includes(url.pathname) || /^\/beans\/[^/]+(?:\/edit)?$/.test(url.pathname) || /^\/cups\/[0-9a-f-]{36}$/.test(url.pathname))
      ? `${url.pathname}${url.search}${url.hash}` : "/discover";
  } catch { return "/discover"; }
}
export function legacyStartRedirect(path: "/discover" | "/brew/prepare", query: StartQuery, forced: Record<string, string> = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) {
    params.append(key, key === "returnTo" ? safePrepareReturnTo(item) : item);
  }
  for (const [key, value] of Object.entries(forced)) if (!params.has(key)) params.set(key, value);
  return `${path}${params.size ? `?${params}` : ""}`;
}
/**
 * 分頁列只在五個分頁的首頁出現（原型 v46：推進來的頁面 .pg 疊在分頁列上面，蓋住它）。
 * 點進配方、杯子、豆子、設定、我的配方這些頁，畫面下方留給那一頁自己的按鈕。
 */
const TAB_ROOT = /^\/(discover|collection|journal|me|brew|brew\/prepare)\/?$/;
export function isBottomNavigationVisible(path: string) {
  return TAB_ROOT.test(path);
}
export function getActiveNavigationHref(path: string) {
  if (path === "/discover" || path.startsWith("/recipes/")) return "/discover";
  if (path === "/journal" || path.startsWith("/journal/") || path === "/plans" || path.startsWith("/plans/")) return "/journal";
  if (path === "/collection" || path.startsWith("/beans/")) return "/collection";
  if (path === "/me" || path.startsWith("/me/")) return "/me";
  if (/^\/brew(\/prepare)?\/?$/.test(path)) return "/brew";
  return null;
}
