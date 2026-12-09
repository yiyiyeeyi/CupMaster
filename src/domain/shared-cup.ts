import { z } from "zod";

/**
 * 「大家在沖」看到的一杯：只從使用者自己公開的那杯紀錄挑出能公開的欄位。
 * 不含 email、帳號 id、器材序號、私人筆記（recordDetails.notes）。
 */
export const sharedCupSchema = z.object({
  id: z.string().min(1),
  nickname: z.string().min(1).max(40),
  recipeTitle: z.string().min(1).max(120),
  sourceRecipeId: z.string().max(180).nullable(),
  beanName: z.string().max(120).nullable(),
  dripper: z.string().max(80).nullable(),
  doseGrams: z.number().nullable(),
  waterGrams: z.number().nullable(),
  temperatureCelsius: z.number().nullable(),
  ratio: z.number().nullable(),
  stars: z.number().int().min(1).max(5).nullable(),
  tasteTags: z.array(z.string().max(40)).max(12),
  words: z.string().max(140).nullable(),
  brewedAt: z.string().nullable(),
  sharedAt: z.string(),
});
export type SharedCup = z.infer<typeof sharedCupSchema>;

const asNumber = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : null;
const asText = (value: unknown, max: number) => typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
/** 安全地往 JSON 裡面走一層；不是物件就回 undefined。 */
const at = (value: unknown, key: string): unknown => typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>)[key] : undefined;

export type SharedCupSource = {
  brewId: string; nickname: string; sharedAt: string; completedAt: string | null;
  recipeSnapshot: unknown; flavorFeedback: unknown; recordDetails: unknown;
};

/** 伺服器讀到資料庫裡那杯紀錄後，轉成公開卡片；資料不完整就回 null，不硬湊。 */
export function toSharedCup(source: SharedCupSource): SharedCup | null {
  const snap = source.recipeSnapshot, fb = source.flavorFeedback, det = source.recordDetails;
  const recipeTitle = asText(at(snap, "title"), 120);
  if (!recipeTitle) return null;
  const stars = asNumber(at(fb, "stars")), tags = at(fb, "tasteTags");
  const card: SharedCup = {
    id: source.brewId,
    nickname: source.nickname,
    recipeTitle,
    sourceRecipeId: asText(at(snap, "sourceRecipeId"), 180),
    beanName: asText(at(at(det, "bean"), "name"), 120) ?? asText(at(at(snap, "bean"), "name"), 120),
    dripper: asText(at(at(snap, "dripper"), "value"), 80),
    doseGrams: asNumber(at(at(snap, "doseGrams"), "value")),
    waterGrams: asNumber(at(at(snap, "totalWaterGrams"), "value")),
    temperatureCelsius: asNumber(at(at(snap, "temperatureCelsius"), "value")),
    ratio: asNumber(at(snap, "ratio")),
    stars: stars !== null && Number.isInteger(stars) && stars >= 1 && stars <= 5 ? stars : null,
    tasteTags: Array.isArray(tags) ? tags.filter((tag): tag is string => typeof tag === "string" && tag.length <= 40).slice(0, 12) : [],
    words: asText(at(fb, "freeformNotes"), 140),
    brewedAt: source.completedAt,
    sharedAt: source.sharedAt,
  };
  const parsed = sharedCupSchema.safeParse(card);
  return parsed.success ? parsed.data : null;
}
