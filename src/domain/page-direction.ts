/** 換頁的方向：往裡走（push）、往外退（pop）、切底部分頁（tab）。決定轉場從哪邊進來。 */
const TAB_ROOTS = new Set(["/discover", "/collection", "/journal", "/me", "/brew/prepare"]);
export type PageDirection = "push" | "pop" | "tab";

const depth = (path: string) => path.split("/").filter(Boolean).length;

export function directionFor(from: string, to: string): PageDirection | null {
  if (from === to) return null;
  if (TAB_ROOTS.has(from) && TAB_ROOTS.has(to)) return "tab";
  if (TAB_ROOTS.has(to) || depth(to) < depth(from)) return "pop";
  if (to.startsWith(`${from}/`)) return "push";
  return depth(to) <= depth(from) && !TAB_ROOTS.has(from) ? "pop" : "push";
}
