import { z } from "zod";
import { QUICK_TASTE_WORDS } from "./quick-tasting";
import { pourMethodSchema, pourPathSchema } from "./schemas";
import type { Recipe } from "./types";

/**
 * 「大家在沖」看到的一杯：只從使用者自己公開的那杯紀錄挑出能公開的欄位。
 * 不含 email、帳號 id、私人筆記（recordDetails.notes）。磨豆機寫實際用的那台和格數，不寫「中細」這種描述。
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
  grinder: z.string().max(100).nullable(),
  grinderSetting: z.string().max(80).nullable(),
  tasteWords: z.array(z.string().max(20)).max(12),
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
  const strings = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  const notes = strings(at(fb, "flavorNotes")), tags = strings(at(fb, "tasteTags"));
  const tasteWords = QUICK_TASTE_WORDS.filter(entry => "note" in entry ? notes.includes(entry.note) : tags.includes(entry.tag)).map(entry => entry.word);
  const equipment = at(snap, "equipment");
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
    grinder: asText(at(equipment, "grinder"), 100),
    grinderSetting: asText(at(equipment, "grinderSetting"), 80),
    tasteWords,
    words: asText(at(fb, "freeformNotes"), 140),
    brewedAt: source.completedAt,
    sharedAt: source.sharedAt,
  };
  const parsed = sharedCupSchema.safeParse(card);
  return parsed.success ? parsed.data : null;
}

/** 公開的一杯怎麼沖：別人按「用這杯沖」或收藏時拿到的配方。只有沖法，沒有私人資料。 */
export const sharedRecipeStepSchema = z.object({
  id: z.string().min(1).max(120), order: z.number().int().nonnegative(), title: z.string().min(1).max(80),
  targetWaterGrams: z.number().finite().nonnegative().max(5000), durationSeconds: z.number().finite().nonnegative().max(3600).optional(),
  pourMethod: pourMethodSchema.optional(), pourPath: pourPathSchema.optional(), instruction: z.string().max(400),
});
export const sharedRecipeSchema = z.object({
  title: z.string().min(1).max(120), method: z.enum(["pour_over", "immersion", "hybrid"]),
  doseGrams: z.number().finite().positive().max(200), totalWaterGrams: z.number().finite().positive().max(5000),
  temperatureCelsius: z.number().finite().min(0).max(100), grindDescription: z.string().max(120),
  dripper: z.string().min(1).max(80), expectedTimeSeconds: z.number().finite().positive().max(7200),
  steps: z.array(sharedRecipeStepSchema).min(1).max(30),
});
export type SharedRecipe = z.infer<typeof sharedRecipeSchema>;
export const sharedCupDetailSchema = z.object({ cup: sharedCupSchema, recipe: sharedRecipeSchema });
export type SharedCupDetail = z.infer<typeof sharedCupDetailSchema>;

/** 從那杯的配方快照挑出「怎麼沖」；缺必要的數字就不提供（不硬補）。 */
export function toSharedRecipe(recipeSnapshot: unknown): SharedRecipe | null {
  const snap = recipeSnapshot, steps = at(snap, "steps");
  const parsed = sharedRecipeSchema.safeParse({
    title: asText(at(snap, "title"), 120),
    method: at(snap, "method"),
    doseGrams: asNumber(at(at(snap, "doseGrams"), "value")),
    totalWaterGrams: asNumber(at(at(snap, "totalWaterGrams"), "value")),
    temperatureCelsius: asNumber(at(at(snap, "temperatureCelsius"), "value")),
    grindDescription: asText(at(at(snap, "grindDescription"), "value"), 120) ?? "",
    dripper: asText(at(at(snap, "dripper"), "value"), 80),
    expectedTimeSeconds: asNumber(at(at(snap, "expectedTimeSeconds"), "value")),
    steps: Array.isArray(steps) ? steps.map(step => ({
      id: at(step, "id"), order: at(step, "order"), title: at(step, "title"), targetWaterGrams: at(step, "targetWaterGrams"),
      durationSeconds: at(step, "durationSeconds"), pourMethod: at(step, "pourMethod"), pourPath: at(step, "pourPath"), instruction: asText(at(step, "instruction"), 400) ?? "",
    })) : [],
  });
  return parsed.success ? parsed.data : null;
}

/** 「用這杯沖」：把公開的配方變成本機可以準備的配方。原本那杯不會被改到。 */
export function recipeFromSharedCup(detail: SharedCupDetail, now: string): Recipe {
  const { cup, recipe } = detail, id = `shared-${cup.id}`;
  return { id, type: "forked", currentVersion: {
    id: `${id}-v1`, recipeId: id, version: 1, title: recipe.title, description: `${cup.nickname} 公開的一杯`, method: recipe.method, author: cup.nickname,
    doseGrams: recipe.doseGrams, totalWaterGrams: recipe.totalWaterGrams, temperatureCelsius: recipe.temperatureCelsius,
    grindDescription: recipe.grindDescription || [cup.grinder, cup.grinderSetting].filter(Boolean).join(" "), dripper: recipe.dripper,
    expectedTimeSeconds: recipe.expectedTimeSeconds, difficulty: "intermediate", roastSuitability: [],
    steps: recipe.steps.map(step => ({ ...step })), createdAt: now,
  } };
}
