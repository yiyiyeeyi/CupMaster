import type { Brew } from "./types";
import { quickTasteWordsFrom } from "./quick-tasting";

export interface MeSummary {
  monthCount: number;
  /** 這個月每一杯沖完的鐘點（6–24，凌晨算到 24 之後的位置不畫）。 */
  hours: number[];
  /** 一句話說你多半什麼時候沖；沒有杯就是 null。 */
  when: string | null;
  morningHour: number | null;
  words: [string, number][];
  favoriteBean: { name: string; count: number } | null;
  total: number;
}

const doneAt = (brew: Brew) => new Date(brew.completedAt ?? brew.updatedAt);

/** 「我」頁的這一期：只看已完成的杯，數字都從紀錄算，不補不猜。 */
export function meSummary(brews: readonly Brew[], today: Date): MeSummary {
  const done = brews.filter(brew => brew.executionStatus === "completed");
  const month = done.filter(brew => { const date = doneAt(brew); return date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth(); });
  const hours = month.map(brew => { const date = doneAt(brew); return date.getHours() + date.getMinutes() / 60; }).filter(hour => hour >= 6);
  const morning = hours.filter(hour => hour < 12), evening = hours.filter(hour => hour >= 18);
  const morningHour = morning.length ? Math.floor(morning.reduce((sum, hour) => sum + hour, 0) / morning.length) : null;
  const when = !hours.length ? null : morning.length >= hours.length / 2 && morningHour !== null ? `你多半在早上 ${morningHour} 點多沖第一杯。` : evening.length >= hours.length / 3 ? "你常在晚上，安靜下來的時候沖。" : "你喜歡下午，慢慢沖一杯。";

  const wordCount = new Map<string, number>();
  for (const brew of done) for (const word of quickTasteWordsFrom(brew.flavorFeedback)) wordCount.set(word, (wordCount.get(word) ?? 0) + 1);
  const words = [...wordCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7);

  const beanCount = new Map<string, number>();
  for (const brew of done) { const name = brew.recordDetails?.bean?.name ?? brew.recipeSnapshot.bean?.name; if (name) beanCount.set(name, (beanCount.get(name) ?? 0) + 1); }
  const top = [...beanCount.entries()].sort((a, b) => b[1] - a[1])[0];

  return { monthCount: month.length, hours, when, morningHour, words, favoriteBean: top ? { name: top[0], count: top[1] } : null, total: done.length };
}
