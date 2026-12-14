import { z } from "zod";
import type { FlavorFeedback, FlavorNote, FlavorOverallImpression, TasteTag } from "./types";
import { quickTasteWordsFrom } from "./quick-tasting";

/**
 * 沖完的另外兩種記法（原型 v46 end.html）：
 * - 慢慢品（2026-12-14 版）：聞、第一口、留下、等它涼、涼了、喜歡嗎。每一步一個二選一，最後組成一句手寫日記。
 * - 分次記：熱、溫、涼各記一輪，照 SCA CVA 的描述強度 0–15、喜好 1–9。
 * 一句話記仍走 quick-tasting。
 */
export const GUIDE_STEPS = [
  { key: "smell", label: "聞", line: ["先別喝。", "端起來，聞一下。"], words: ["像水果", "像堅果"], diary: "聞起來" },
  { key: "sip", label: "第一口", line: ["小小一口，", "在嘴裡停一下。"], words: ["亮亮的", "圓圓的"], diary: "第一口" },
  { key: "after", label: "留下", line: ["吞下去，", "慢慢呼一口氣。"], words: ["一下就散了", "一直留著"], diary: "尾巴" },
  { key: "wait", label: "等", line: ["放著，", "等它涼一點。"], words: [], diary: "" },
  { key: "cool", label: "涼了", line: ["涼了，", "再喝一口。"], words: ["更甜了", "變酸了"], diary: "涼了" },
  { key: "like", label: "這一杯", line: ["喜歡嗎？"], words: ["喜歡", "還好"], diary: "" },
] as const;
export type GuideStepKey = (typeof GUIDE_STEPS)[number]["key"];
/** 「等」要等多久（秒）：一口熱的之後放著，大約五分鐘再喝。 */
export const GUIDE_WAIT_SECONDS = 300;

/** 2026-12-14 以前的慢慢品是多選詞，舊紀錄裡的詞照樣讀得進來。 */
const LEGACY_WORDS = {
  smell: ["花香", "水果", "焦糖", "堅果", "巧克力", "茶"], sip: ["酸酸亮亮", "甜甜的", "圓圓的", "柑橘", "莓果", "可可"],
  after: ["很乾淨", "香很久", "有點苦", "有點澀"], like: ["很喜歡", "還不錯", "普通"],
} as const;

/** 慢慢品的詞對到既有的風味欄位；「水果」「一直留著」太籠統，不硬對。 */
const GUIDE_MAP: Record<string, { note: FlavorNote } | { tag: TasteTag }> = {
  像堅果: { note: "nutty" }, 亮亮的: { tag: "bright" }, 一下就散了: { tag: "clean" }, 更甜了: { tag: "sweet" }, 變酸了: { tag: "sour" },
  花香: { note: "floral" }, 焦糖: { note: "caramel" }, 堅果: { note: "nutty" }, 巧克力: { note: "chocolate" }, 茶: { note: "tea_like" },
  酸酸亮亮: { tag: "bright" }, 甜甜的: { tag: "sweet" }, 圓圓的: { tag: "smooth" }, 柑橘: { note: "citrus" }, 莓果: { note: "berry" }, 可可: { note: "chocolate" },
  很乾淨: { tag: "clean" }, 香很久: { tag: "aromatic" }, 有點苦: { tag: "bitter" }, 有點澀: { tag: "astringent" },
};
const LIKE_MAP: Record<string, FlavorOverallImpression> = { 喜歡: "liked", 還好: "neutral", 很喜歡: "liked", 還不錯: "liked", 普通: "neutral" };

const unique = <T>(items: T[]) => new Set(items).size === items.length;
const guideStepSchema = (words: readonly string[]) => z.object({ words: z.array(z.string()).refine(unique, "同一個詞不能選兩次。").refine(list => list.every(word => words.includes(word)), "不是這一步的詞。"), note: z.string().trim().max(200).optional() });
const stepWords = (key: "smell" | "sip" | "after" | "cool" | "like") => [...(GUIDE_STEPS.find(step => step.key === key)?.words ?? []), ...(key === "cool" ? [] : LEGACY_WORDS[key])];
export const guidedTastingSchema = z.object({
  smell: guideStepSchema(stepWords("smell")), sip: guideStepSchema(stepWords("sip")), after: guideStepSchema(stepWords("after")),
  cool: guideStepSchema(stepWords("cool")).refine(step => step.words.length <= 1, "涼了只選一個。").optional(),
  like: guideStepSchema(stepWords("like")).refine(step => step.words.length <= 1, "喜不喜歡只選一個。"),
});
export type GuidedTasting = z.infer<typeof guidedTastingSchema>;
type GuideKey = "smell" | "sip" | "after" | "cool" | "like";

/** 慢慢品點過的選擇，組成一句日記：「聞起來像水果，第一口亮亮的，尾巴一直留著，涼了更甜了。喜歡。」 */
export function guidedDiary(guided: GuidedTasting): string {
  const parts: string[] = [];
  for (const step of GUIDE_STEPS) {
    if (step.key === "wait" || step.key === "like") continue;
    const words = guided[step.key as GuideKey]?.words ?? [];
    if (words.length) parts.push(`${step.diary}${words.join("、")}`);
  }
  const like = guided.like.words[0];
  return parts.length ? `${parts.join("，")}。${like ? `${like}。` : ""}` : like ? `${like}。` : "";
}

export const CUPPING_PHASES = [{ key: "hot", label: "熱" }, { key: "warm", label: "溫" }, { key: "cool", label: "涼" }] as const;
export const CUPPING_ATTRIBUTES = [
  { key: "aroma", label: "香氣", en: "Aroma" }, { key: "flavor", label: "風味", en: "Flavor" }, { key: "aftertaste", label: "餘韻", en: "Aftertaste" },
  { key: "acidity", label: "酸質", en: "Acidity" }, { key: "sweetness", label: "甜感", en: "Sweetness" }, { key: "mouthfeel", label: "口感", en: "Mouthfeel" },
] as const;
export type CuppingPhase = (typeof CUPPING_PHASES)[number]["key"];
export type CuppingAttribute = (typeof CUPPING_ATTRIBUTES)[number]["key"];
const intensity = z.number().int().min(0).max(15);
export const cuppingRoundSchema = z.object({
  phase: z.enum(["hot", "warm", "cool"]),
  at: z.string().datetime(),
  intensity: z.object({ aroma: intensity, flavor: intensity, aftertaste: intensity, acidity: intensity, sweetness: intensity, mouthfeel: intensity }).partial(),
  liking: z.number().int().min(1).max(9).optional(),
  note: z.string().trim().max(200).optional(),
});
export const cuppingSheetSchema = z.object({ rounds: z.array(cuppingRoundSchema).max(3).refine(rounds => unique(rounds.map(round => round.phase)), "每個溫度只記一輪。") });
export type CuppingRound = z.infer<typeof cuppingRoundSchema>;
export type CuppingSheet = z.infer<typeof cuppingSheetSchema>;

export const roundFilled = (round: Pick<CuppingRound, "intensity" | "liking" | "note"> | undefined) => !!round && (Object.values(round.intensity).some(value => value !== undefined) || round.liking !== undefined || !!round.note?.trim());

/** 慢慢品選的詞 → 既有的風味欄位、整體印象、筆記。 */
export function guidedFeedbackFields(guided: GuidedTasting) {
  const flavorNotes: FlavorNote[] = [], tasteTags: TasteTag[] = [];
  for (const step of [guided.smell, guided.sip, guided.after, guided.cool]) for (const word of step?.words ?? []) {
    const mapped = GUIDE_MAP[word];
    if (!mapped) continue;
    if ("note" in mapped) { if (!flavorNotes.includes(mapped.note)) flavorNotes.push(mapped.note); } else if (!tasteTags.includes(mapped.tag)) tasteTags.push(mapped.tag);
  }
  const like = guided.like.words[0];
  const notes = [guided.smell, guided.sip, guided.after, guided.cool, guided.like].map(step => step?.note?.trim()).filter(Boolean).join("。");
  return { flavorNotes, tasteTags, overallImpression: like ? LIKE_MAP[like] : undefined, freeformNotes: notes ? notes.slice(0, 500) : undefined };
}

/** 分次記的整體印象：用最後記的那輪喜好。7 以上喜歡、4–6 普通、3 以下不喜歡。 */
export function cuppingImpression(sheet: CuppingSheet): FlavorOverallImpression | undefined {
  const liked = [...sheet.rounds].reverse().find(round => round.liking !== undefined)?.liking;
  if (liked === undefined) return undefined;
  return liked >= 7 ? "liked" : liked >= 4 ? "neutral" : "disliked";
}

/** 這杯拿來當標題的詞：慢慢品就用選的詞（不含喜歡與否）。 */
export function guidedWords(guided: GuidedTasting | undefined): string[] {
  return guided ? [...guided.smell.words, ...guided.sip.words, ...guided.after.words, ...(guided.cool?.words ?? [])] : [];
}

/** 這杯拿來顯示的感覺詞：慢慢品記的就用慢慢品的詞，否則用一句話記選的詞。 */
export function cupTasteWords(feedback: Pick<FlavorFeedback, "flavorNotes" | "tasteTags" | "guided"> | null | undefined): string[] {
  return feedback?.guided ? guidedWords(feedback.guided) : quickTasteWordsFrom(feedback);
}

/** 涼了以後（原型 end.html「十分鐘後」）：跟熱的時候比，變了什麼。 */
export const COOLED_CHANGES = [{ key: "sweeter", label: "更甜了" }, { key: "same", label: "差不多" }, { key: "sourer", label: "變酸了" }, { key: "bitterer", label: "變苦了" }] as const;
export type CooledChange = (typeof COOLED_CHANGES)[number]["key"];
export const cooledTastingSchema = z.object({
  change: z.enum(["sweeter", "same", "sourer", "bitterer"]).optional(),
  note: z.string().trim().max(200).optional(),
  at: z.iso.datetime(),
}).refine(value => value.change !== undefined || !!value.note, { message: "涼了以後至少選一個或寫一句。" });
export type CooledTasting = z.infer<typeof cooledTastingSchema>;

/** 「變酸了。還是很好喝。」 */
export function cooledLine(cooled: CooledTasting): string {
  const label = COOLED_CHANGES.find(item => item.key === cooled.change)?.label;
  return `${label ? `${label}。` : ""}${cooled.note ? cooled.note.replace(/[。.]?$/, "。") : ""}`;
}
