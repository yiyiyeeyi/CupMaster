import { z } from "zod";
import type { FlavorFeedback, FlavorNote, FlavorOverallImpression, TasteTag } from "./types";
import { quickTasteWordsFrom } from "./quick-tasting";

/**
 * 沖完的另外兩種記法（原型 v46 end.html）：
 * - 慢慢品：聞、喝、留下、喜不喜歡，一步一步點感覺。
 * - 分次記：熱、溫、涼各記一輪，照 SCA CVA 的描述強度 0–15、喜好 1–9。
 * 一句話記仍走 quick-tasting。
 */
export const GUIDE_STEPS = [
  { key: "smell", label: "聞", line: ["先別喝。", "端起來，吸一口香。"], words: ["花香", "水果", "焦糖", "堅果", "巧克力", "茶"] },
  { key: "sip", label: "喝", line: ["小小一口，", "在嘴裡停一下。"], words: ["酸酸亮亮", "甜甜的", "圓圓的", "柑橘", "莓果", "可可"] },
  { key: "after", label: "留下", line: ["吞下去，", "慢慢把氣呼出來。"], words: ["很乾淨", "香很久", "有點苦", "有點澀"] },
  { key: "like", label: "這一杯", line: ["喜歡嗎？"], words: ["很喜歡", "還不錯", "普通"] },
] as const;
export type GuideStepKey = (typeof GUIDE_STEPS)[number]["key"];

/** 慢慢品的詞對到既有的風味欄位；「水果」太籠統，不硬對。 */
const GUIDE_MAP: Record<string, { note: FlavorNote } | { tag: TasteTag }> = {
  花香: { note: "floral" }, 焦糖: { note: "caramel" }, 堅果: { note: "nutty" }, 巧克力: { note: "chocolate" }, 茶: { note: "tea_like" },
  酸酸亮亮: { tag: "bright" }, 甜甜的: { tag: "sweet" }, 圓圓的: { tag: "smooth" }, 柑橘: { note: "citrus" }, 莓果: { note: "berry" }, 可可: { note: "chocolate" },
  很乾淨: { tag: "clean" }, 香很久: { tag: "aromatic" }, 有點苦: { tag: "bitter" }, 有點澀: { tag: "astringent" },
};
const LIKE_MAP: Record<string, FlavorOverallImpression> = { 很喜歡: "liked", 還不錯: "liked", 普通: "neutral" };

const unique = <T>(items: T[]) => new Set(items).size === items.length;
const guideStepSchema = <W extends readonly [string, ...string[]]>(words: W) => z.object({ words: z.array(z.enum(words)).refine(unique, "同一個詞不能選兩次。"), note: z.string().trim().max(200).optional() });
export const guidedTastingSchema = z.object({
  smell: guideStepSchema(GUIDE_STEPS[0].words), sip: guideStepSchema(GUIDE_STEPS[1].words), after: guideStepSchema(GUIDE_STEPS[2].words), like: guideStepSchema(GUIDE_STEPS[3].words).refine(step => step.words.length <= 1, "喜不喜歡只選一個。"),
});
export type GuidedTasting = z.infer<typeof guidedTastingSchema>;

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
  for (const step of [guided.smell, guided.sip, guided.after]) for (const word of step.words) {
    const mapped = GUIDE_MAP[word];
    if (!mapped) continue;
    if ("note" in mapped) { if (!flavorNotes.includes(mapped.note)) flavorNotes.push(mapped.note); } else if (!tasteTags.includes(mapped.tag)) tasteTags.push(mapped.tag);
  }
  const like = guided.like.words[0];
  const notes = [guided.smell, guided.sip, guided.after, guided.like].map(step => step.note?.trim()).filter(Boolean).join("。");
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
  return guided ? [...guided.smell.words, ...guided.sip.words, ...guided.after.words] : [];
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
