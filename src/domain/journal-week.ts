import { journalDateKey } from "./journal";

export interface JournalWeekDay { key: string; date: Date; weekday: string; day: number; count: number; today: boolean; future: boolean }

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

/** 這週（週一到週日）每天沖了幾杯。只數已完成的杯。 */
export function journalWeek(today: Date, completedAt: readonly string[], timeZone?: string): JournalWeekDay[] {
  const counts = new Map<string, number>();
  for (const at of completedAt) { const key = journalDateKey(at, timeZone); counts.set(key, (counts.get(key) ?? 0) + 1); }
  const todayKey = journalDateKey(today, timeZone);
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index), key = journalDateKey(date, timeZone);
    return { key, date, weekday: WEEKDAYS[date.getDay()], day: date.getDate(), count: counts.get(key) ?? 0, today: key === todayKey, future: key > todayKey };
  });
}

/** 「早上 8:40」這種說法。 */
export function journalTimeOfDay(at: string | Date): string {
  const date = new Date(at), hour = date.getHours(), minute = String(date.getMinutes()).padStart(2, "0");
  const part = hour < 5 ? "深夜" : hour < 11 ? "早上" : hour < 13 ? "中午" : hour < 18 ? "下午" : "晚上";
  return `${part} ${hour % 12 || 12}:${minute}`;
}

/** 往前幾週（含這週），每週週一到週日；給日誌上面一週一週滑的小月曆。 */
export function journalWeeks(today: Date, completedAt: readonly string[], weeks = 4, timeZone?: string): JournalWeekDay[][] {
  return Array.from({ length: weeks }, (_, index) => {
    const anchor = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (weeks - 1 - index) * 7);
    return journalWeek(anchor, completedAt, timeZone).map(day => ({ ...day, today: journalDateKey(day.date, timeZone) === journalDateKey(today, timeZone), future: journalDateKey(day.date, timeZone) > journalDateKey(today, timeZone) }));
  });
}
