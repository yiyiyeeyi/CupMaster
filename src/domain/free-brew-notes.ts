import type { Brew, BrewRecordDetailsInput } from "./types";
import { brewNumbers, isFreeBrew } from "./free-brew";

/** 自己沖那一句話和那張表共用的內容。null／空字串＝沒填，存檔時也不會替他填。 */
export interface FreeBrewNotes {
  bean: { id: string | null; name: string } | null;
  dose: number | null; water: number | null; temperature: number | null;
  grindSize: string | null; grinderSetting: string; dripper: string | null; method: string | null;
  pours: { startSeconds: number | null; toGrams: number | null }[];
  note: string;
}
export const emptyFreeBrewNotes = (): FreeBrewNotes => ({ bean: null, dose: null, water: null, temperature: null, grindSize: null, grinderSetting: "", dripper: null, method: null, pours: [], note: "" });

export const GRIND_SIZES = ["細", "中細", "中", "中粗", "粗"] as const;
export const FREE_DRIPPERS = ["V60", "Origami", "Kalita", "聰明杯"] as const;
/** 怎麼沖：`levels` 是每一段倒完時水量到哪裡（畫小圖用，不會存成數字）；null＝一直慢慢倒。 */
export const POUR_METHODS: readonly { name: string; levels: readonly number[] | null }[] = [
  { name: "一次倒完", levels: [1] }, { name: "三段式", levels: [.16, .58, 1] }, { name: "四六法", levels: [.2, .4, .6, .8, 1] }, { name: "中間慢慢倒", levels: null },
];
const isEmptyPour = (pour: FreeBrewNotes["pours"][number]) => pour.startSeconds === null && pour.toGrams === null;

/** 換一種沖法：每一段還沒寫過數字，就照新的沖法排好空格；寫過的不動。 */
export function withMethod(notes: FreeBrewNotes, method: string | null, detailed: boolean): FreeBrewNotes {
  const pours = notes.pours.every(isEmptyPour) ? (detailed ? blankPours(method) : []) : notes.pours;
  return { ...notes, method, pours };
}
export function blankPours(method: string | null): FreeBrewNotes["pours"] {
  const count = POUR_METHODS.find(item => item.name === method)?.levels?.length ?? 0;
  return Array.from({ length: count }, () => ({ startSeconds: null, toGrams: null }));
}

/** 存檔用：只寫有填的；什麼都沒填就是 null。 */
export function freeBrewDetails(notes: FreeBrewNotes): BrewRecordDetailsInput | null {
  const setting = notes.grinderSetting.trim(), note = notes.note.trim(), pours = notes.pours.filter(pour => !isEmptyPour(pour));
  const equipment = { ...(notes.dripper && { dripper: notes.dripper }), ...(setting && { grinderSetting: setting }), ...(notes.grindSize && { grindSize: notes.grindSize }) };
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
    grindSize: d?.equipment?.grindSize ?? null, grinderSetting: d?.equipment?.grinderSetting ?? "", dripper: d?.equipment?.dripper ?? null,
    method: d?.pouring?.method ?? null, pours: d?.pouring?.pours?.map(pour => ({ ...pour })) ?? [], note: d?.notes ?? "",
  };
}

export interface LastCup { bean: string | null; dose: number | null; water: number | null; temperature: number | null; grindSize: string | null; method: string | null; }
/** 淡色的字：上次那杯的。只是提示，不碰就不會存。每一格找最近一次有的；`from` 是從哪一杯點進來的，先看它。 */
export function lastCup(brews: readonly Brew[], from?: string | null): LastCup {
  const cups = brews.filter(brew => brew.executionStatus === "completed" && !brew.legacyPreparationId)
    .sort((a, b) => Number(b.id === from) - Number(a.id === from) || (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt));
  const latest = <T,>(read: (brew: Brew) => T | null | undefined): T | null => { for (const brew of cups) { const value = read(brew); if (value !== null && value !== undefined) return value; } return null; };
  return {
    bean: latest(brew => brew.recordDetails?.bean?.name ?? brew.recipeSnapshot.bean?.name),
    dose: latest(brew => brewNumbers(brew).dose), water: latest(brew => brewNumbers(brew).water), temperature: latest(brew => brewNumbers(brew).temperature),
    grindSize: latest(brew => brew.recordDetails?.equipment?.grindSize),
    method: latest(brew => brew.recordDetails?.pouring?.method ?? (isFreeBrew(brew) ? null : brew.sourceRecipeId === "four-six-method" ? "四六法" : null)),
  };
}
