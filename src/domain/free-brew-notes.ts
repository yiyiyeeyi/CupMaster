import type { Brew, BrewRecordDetailsInput } from "./types";
import { brewNumbers, isFreeBrew } from "./free-brew";
import { spokenNumber } from "./spoken-brew";

/** 自己沖那一句話的內容。null／空字串＝沒填，存檔時也不會替他填。 */
export interface FreeBrewNotes {
  bean: { id: string | null; name: string } | null;
  dose: number | null; water: number | null; temperature: number | null;
  grindSize: string | null; grinderSetting: string; dripper: string | null; filter: string | null; method: string | null;
  pours: { startSeconds: number | null; toGrams: number | null }[];
  note: string;
}
export const emptyFreeBrewNotes = (): FreeBrewNotes => ({ bean: null, dose: null, water: null, temperature: null, grindSize: null, grinderSetting: "", dripper: null, filter: null, method: null, pours: [], note: "" });

export const GRIND_SIZES = ["細", "中細", "中", "中粗", "粗"] as const;
export const FREE_DRIPPERS = ["V60", "Origami", "Kalita", "聰明杯"] as const;
export const FREE_FILTERS = ["漂白", "無漂白", "金屬濾網"] as const;
export const filterLabel = (filter: string) => /濾[紙網布]$/.test(filter) ? filter : `${filter}濾紙`;
/** 怎麼沖：`levels` 是每一段倒完時水量到哪裡（畫小圖用，不會存成數字）；null＝一直慢慢倒。 */
export const POUR_METHODS: readonly { name: string; levels: readonly number[] | null }[] = [
  { name: "一次倒完", levels: [1] }, { name: "三段式", levels: [.16, .58, 1] }, { name: "四六法", levels: [.2, .4, .6, .8, 1] }, { name: "中間慢慢倒", levels: null },
];
const isEmptyPour = (pour: FreeBrewNotes["pours"][number]) => pour.startSeconds === null && pour.toGrams === null;

/** 後面沒寫的空格不存；中間沒寫的留著，才知道寫的是第幾次。 */
export function withoutTrailingBlankPours<T extends FreeBrewNotes["pours"][number]>(pours: readonly T[]): T[] {
  let end = pours.length;
  while (end > 0 && pours[end - 1].startSeconds === null && pours[end - 1].toGrams === null) end -= 1;
  return pours.slice(0, end);
}

/** 這種沖法分幾次倒：「四六法」「4 段」「分三次」；看不出來就是 0。 */
export function pourCount(method: string | null): number {
  const known = POUR_METHODS.find(item => item.name === method);
  if (known) return known.levels?.length ?? 0;
  const said = /(\d+|[一二兩三四五六七八九十]+) ?[段次]/.exec(method ?? ""), count = said && spokenNumber(said[1]);
  return count && Number.isInteger(count) && count <= 12 ? count : 0;
}
/** 換一種沖法：次數一樣就留著寫過的每一次，不一樣就重來。 */
export function withMethod(notes: FreeBrewNotes, method: string | null): FreeBrewNotes {
  return { ...notes, method, pours: pourCount(method) === pourCount(notes.method) ? notes.pours : [] };
}

export interface PlannedPour { startSeconds: number; toGrams: number; /** 使用者自己寫的；不是的話只是畫線用的淡色建議，不會存。 */ own: boolean }
/** 畫那條線用：寫過的照寫的，沒寫的排一個大概。只倒一次或看不出幾次就沒有線。 */
export function pourPlan(notes: FreeBrewNotes, lastWater: number | null): PlannedPour[] {
  const count = Math.max(pourCount(notes.method), notes.pours.length);
  if (count < 2) return [];
  const levels = POUR_METHODS.find(item => item.name === notes.method)?.levels, water = notes.water ?? lastWater ?? 240, gap = count > 3 ? 30 : 40;
  const plan: PlannedPour[] = [];
  for (let index = 0; index < count; index += 1) {
    const written = notes.pours[index], before = plan[index - 1], later = notes.pours.slice(index + 1);
    const nextStart = later.find(pour => pour.startSeconds !== null)?.startSeconds ?? Infinity, nextGrams = later.find(pour => pour.toGrams !== null)?.toGrams ?? Infinity;
    const level = levels?.length === count ? levels[index] : (index + 1) / count;
    plan.push({
      startSeconds: written?.startSeconds ?? (index === 0 ? 0 : Math.max(before.startSeconds, Math.min(nextStart, Math.max(index * gap, before.startSeconds + 15)))),
      toGrams: written?.toGrams ?? Math.max(before?.toGrams ?? 1, Math.min(nextGrams, Math.max(Math.round(water * level / 5) * 5, (before?.toGrams ?? 0) + 5))),
      own: !!written && !isEmptyPour(written),
    });
  }
  return plan;
}
/** 拖一個點：五克、五秒一格，不會越過前後兩次；只有拖過的那一次算寫了。 */
export function movePour(notes: FreeBrewNotes, lastWater: number | null, index: number, startSeconds: number, toGrams: number): FreeBrewNotes {
  const plan = pourPlan(notes, lastWater), before = plan[index - 1], after = plan[index + 1];
  const between = (value: number, low: number, high: number) => Math.max(low, Math.min(high, Math.round(value / 5) * 5));
  const moved = {
    startSeconds: index === 0 ? 0 : between(startSeconds, before.startSeconds + 15, after ? after.startSeconds - 15 : 3600),
    toGrams: between(toGrams, (before?.toGrams ?? 0) + 5, after ? after.toGrams - 5 : 2000),
  };
  return { ...notes, pours: plan.map((_, at) => at === index ? moved : notes.pours[at] ?? { startSeconds: null, toGrams: null }) };
}

/** 只知道 C40、C2 大概幾格是多細（各家說法差幾格），用來圈一下；別的磨豆機不猜，也不會存。 */
export function approximateGrind(setting: string): (typeof GRIND_SIZES)[number] | null {
  const match = /(C40|C2)(?!\d)\D*(\d+(?:\.\d+)?)/i.exec(setting);
  if (!match) return null;
  const index = (match[1].toUpperCase() === "C40" ? [17, 22, 27, 32] : [12, 17, 20, 23]).findIndex(top => Number(match[2]) <= top);
  return GRIND_SIZES[index < 0 ? 4 : index];
}

/** 大字下面那一行小字：寫了才有的細節。 */
export function fineDetails(notes: FreeBrewNotes): string {
  const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const pours = notes.pours.filter(pour => !isEmptyPour(pour)).map(pour => [pour.startSeconds && clock(pour.startSeconds), pour.toGrams === null ? "開始倒" : `倒到 ${pour.toGrams} 克`].filter(Boolean).join(" "));
  return [notes.grindSize && notes.grinderSetting.trim(), notes.filter && filterLabel(notes.filter), ...pours].filter(Boolean).join("，");
}

/** 存檔用：只寫有填的；什麼都沒填就是 null。 */
export function freeBrewDetails(notes: FreeBrewNotes): BrewRecordDetailsInput | null {
  const setting = notes.grinderSetting.trim(), note = notes.note.trim(), pours = withoutTrailingBlankPours(notes.pours);
  const equipment = { ...(notes.dripper && { dripper: notes.dripper }), ...(notes.filter && { filter: notes.filter }), ...(setting && { grinderSetting: setting }), ...(notes.grindSize && { grindSize: notes.grindSize }) };
  const pouring = { ...(notes.method && { method: notes.method }), ...(pours.length && { pours }) };
  const details: BrewRecordDetailsInput = {
    ...(notes.bean && { bean: { name: notes.bean.name } }), ...(Object.keys(equipment).length && { equipment }),
    ...(notes.dose !== null && { actualDoseGrams: notes.dose }), ...(notes.water !== null && { actualWaterGrams: notes.water }), ...(notes.temperature !== null && { actualTemperatureCelsius: notes.temperature }),
    ...(Object.keys(pouring).length && { pouring }), ...(note && { notes: note }),
  };
  return Object.keys(details).length ? details : null;
}

/** 這杯已經寫下來的（按開始前填的，沖完接著用）。 */
export function freeBrewNotesFrom(brew: Pick<Brew, "beanId" | "recordDetails">): FreeBrewNotes {
  const d = brew.recordDetails, name = d?.bean?.name;
  return {
    bean: name ? { id: brew.beanId ?? null, name } : null,
    dose: d?.actualDoseGrams ?? null, water: d?.actualWaterGrams ?? null, temperature: d?.actualTemperatureCelsius ?? null,
    grindSize: d?.equipment?.grindSize ?? null, grinderSetting: d?.equipment?.grinderSetting ?? "", dripper: d?.equipment?.dripper ?? null, filter: d?.equipment?.filter ?? null,
    method: d?.pouring?.method ?? null, pours: d?.pouring?.pours?.map(pour => ({ ...pour })) ?? [], note: d?.notes ?? "",
  };
}

export interface LastCup { bean: string | null; dose: number | null; water: number | null; temperature: number | null; grindSize: string | null; dripper: string | null; method: string | null; }
/** 淡色的字：上次那杯的。只是提示，不碰就不會存。每一格找最近一次有的；`from` 是從哪一杯點進來的，先看它。 */
export function lastCup(brews: readonly Brew[], from?: string | null): LastCup {
  const cups = brews.filter(brew => brew.executionStatus === "completed" && !brew.legacyPreparationId)
    .sort((a, b) => Number(b.id === from) - Number(a.id === from) || (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt));
  const latest = <T,>(read: (brew: Brew) => T | null | undefined): T | null => { for (const brew of cups) { const value = read(brew); if (value !== null && value !== undefined) return value; } return null; };
  return {
    bean: latest(brew => brew.recordDetails?.bean?.name ?? brew.recipeSnapshot.bean?.name),
    dose: latest(brew => brewNumbers(brew).dose), water: latest(brew => brewNumbers(brew).water), temperature: latest(brew => brewNumbers(brew).temperature),
    grindSize: latest(brew => brew.recordDetails?.equipment?.grindSize),
    dripper: latest(brew => brew.recordDetails?.equipment?.dripper || (isFreeBrew(brew) ? null : brew.recipeSnapshot.dripper.value || null)),
    method: latest(brew => brew.recordDetails?.pouring?.method ?? (isFreeBrew(brew) ? null : brew.sourceRecipeId === "four-six-method" ? "四六法" : null)),
  };
}
